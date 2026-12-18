<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Resources\SaleDocumentResource;
use App\Models\SaleDocument;
use Illuminate\Http\JsonResponse;

class SaleDocumentController extends Controller
{
    /** Registro de ventas: boletas y facturas emitidas, con totales del período filtrado. */
    public function index(AdminListRequest $request): JsonResponse
    {
        $query = SaleDocument::query()
            ->when($request->validated('type'), fn ($q, $type) => $q->where('type', $type))
            ->when($request->validated('channel'), fn ($q, $channel) => $q->whereHas('order', fn ($o) => $o->where('channel', $channel)))
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w
                    ->where('customer_name', 'like', $like)
                    ->orWhere('customer_doc_number', 'like', $like)
                    ->when(preg_match('/^([A-Za-z]\d{3})-?(\d+)$/', $term, $m), fn ($w) => $w
                        ->orWhere(fn ($c) => $c->where('series', strtoupper($m[1]))->where('number', (int) $m[2]))));
            })
            ->when($request->validated('from'), fn ($q, $from) => $q->whereDate('issued_at', '>=', $from))
            ->when($request->validated('to'), fn ($q, $to) => $q->whereDate('issued_at', '<=', $to));

        $valid = (clone $query)->where('status', 'emitido');

        $documents = $query->with('order')->latest('issued_at')->latest('id')->paginate($request->perPage());

        return response()->json([
            'summary' => [
                'count' => (clone $valid)->count(),
                'subtotal' => round((float) (clone $valid)->sum('subtotal'), 2),
                'igv' => round((float) (clone $valid)->sum('igv'), 2),
                'total' => round((float) (clone $valid)->sum('total'), 2),
            ],
            'data' => SaleDocumentResource::collection($documents->items()),
            'meta' => [
                'current_page' => $documents->currentPage(),
                'last_page' => $documents->lastPage(),
                'total' => $documents->total(),
            ],
        ]);
    }
}
