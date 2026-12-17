<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AddressRequest;
use App\Http\Resources\AddressResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Todas las consultas pasan por $request->user()->addresses(): nadie ve direcciones ajenas. */
class AddressController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return AddressResource::collection($request->user()->addresses()->latest()->get());
    }

    public function store(AddressRequest $request): JsonResponse
    {
        $address = $request->user()->addresses()->create($request->validated());

        return (new AddressResource($address))->response()->setStatusCode(201);
    }

    public function show(Request $request, int $address): AddressResource
    {
        return new AddressResource($request->user()->addresses()->findOrFail($address));
    }

    public function update(AddressRequest $request, int $address): AddressResource
    {
        $model = $request->user()->addresses()->findOrFail($address);
        $model->update($request->validated());

        return new AddressResource($model);
    }

    public function destroy(Request $request, int $address): JsonResponse
    {
        $request->user()->addresses()->findOrFail($address)->delete();

        return response()->json(null, 204);
    }
}
