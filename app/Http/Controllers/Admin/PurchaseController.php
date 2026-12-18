<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\PurchaseRequest;
use App\Http\Resources\PurchaseResource;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PurchaseController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $purchases = Purchase::query()
            ->with(['supplier', 'user'])
            ->withCount('items')
            ->when($request->validated('supplier_id'), fn ($q, $id) => $q->where('supplier_id', $id))
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w
                    ->where('number', 'like', $like)
                    ->orWhere('series', 'like', $like)
                    ->orWhereHas('supplier', fn ($s) => $s->where('name', 'like', $like)->orWhere('ruc', 'like', $like)));
            })
            ->when($request->validated('from'), fn ($q, $from) => $q->whereDate('issue_date', '>=', $from))
            ->when($request->validated('to'), fn ($q, $to) => $q->whereDate('issue_date', '<=', $to))
            ->latest('issue_date')
            ->latest('id')
            ->paginate($request->perPage());

        return PurchaseResource::collection($purchases);
    }

    public function store(PurchaseRequest $request, PurchaseService $purchases): JsonResponse
    {
        $purchase = $purchases->register($request->validated(), $request->user());

        return (new PurchaseResource($this->loadFull($purchase)))->response()->setStatusCode(201);
    }

    public function show(Purchase $purchase): PurchaseResource
    {
        return new PurchaseResource($this->loadFull($purchase));
    }

    /** Anula la compra y retira del stock lo ingresado. */
    public function void(Purchase $purchase, PurchaseService $purchases): PurchaseResource
    {
        return new PurchaseResource($this->loadFull($purchases->void($purchase)));
    }

    private function loadFull(Purchase $purchase): Purchase
    {
        return $purchase->load(['supplier', 'user', 'items.variant']);
    }
}
