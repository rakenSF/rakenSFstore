<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\CouponRequest;
use App\Http\Resources\CouponResource;
use App\Models\Coupon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CouponController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $coupons = Coupon::withCount('orders')
            ->when($request->validated('q'), fn ($q, $term) => $q->where('code', 'like', '%'.addcslashes(strtoupper($term), '%_\\').'%'))
            ->latest('id')
            ->paginate($request->perPage());

        return CouponResource::collection($coupons);
    }

    public function store(CouponRequest $request): JsonResponse
    {
        $coupon = Coupon::create($request->validated());

        return (new CouponResource($coupon))->response()->setStatusCode(201);
    }

    public function show(Coupon $coupon): CouponResource
    {
        return new CouponResource($coupon->loadCount('orders'));
    }

    public function update(CouponRequest $request, Coupon $coupon): CouponResource
    {
        $coupon->update($request->validated());

        return new CouponResource($coupon);
    }

    public function destroy(Coupon $coupon): JsonResponse
    {
        // Los pedidos conservan su descuento; solo pierden la referencia al cupón.
        $coupon->delete();

        return response()->json(null, 204);
    }
}
