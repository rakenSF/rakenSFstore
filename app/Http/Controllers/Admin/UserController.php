<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\UpdateUserActiveRequest;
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
            ->latest('id')
            ->paginate($request->perPage());

        return UserResource::collection($users);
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
