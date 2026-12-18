<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\StoreStaffRequest;
use App\Http\Requests\Admin\UpdateUserActiveRequest;
use App\Http\Requests\Admin\UpdateUserRoleRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class UserController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $users = User::withCount('orders')
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like));
            })
            ->when($request->validated('role'), fn ($q, $role) => $q->where('role', $role))
            ->latest('id')
            ->paginate($request->perPage());

        return UserResource::collection($users);
    }

    /** Alta de un empleado con rol vendedor. */
    public function store(StoreStaffRequest $request): JsonResponse
    {
        $user = new User($request->validated());
        $user->role = Role::Vendedor;
        $user->save();

        return (new UserResource($user->loadCount('orders')))->response()->setStatusCode(201);
    }

    /** Cambia el rol entre cliente y vendedor. Un administrador no puede cambiarse a sí mismo. */
    public function updateRole(UpdateUserRoleRequest $request, User $user): UserResource|JsonResponse
    {
        if ($user->is($request->user()) || $user->isAdmin()) {
            return response()->json(['message' => 'No se puede cambiar el rol de un administrador.'], 422);
        }

        $user->role = Role::from($request->validated('role'));
        $user->save();

        if (! $user->isStaff()) {
            // Al dejar de ser vendedor se cierran sus sesiones para que pierda el acceso a la caja.
            $user->tokens()->delete();
        }

        return new UserResource($user->loadCount('orders'));
    }

    /** Activa o desactiva una cuenta. Desactivar cierra todas sus sesiones. */
    public function updateActive(UpdateUserActiveRequest $request, User $user): UserResource|JsonResponse
    {
        if ($user->is($request->user())) {
            return response()->json(['message' => 'No puedes desactivar tu propia cuenta.'], 422);
        }

        $user->active = $request->boolean('active');
        $user->save();

        if (! $user->active) {
            $user->tokens()->delete();
        }

        return new UserResource($user->loadCount('orders'));
    }
}
