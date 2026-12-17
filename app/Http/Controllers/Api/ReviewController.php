<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreReviewRequest;
use App\Http\Resources\ReviewResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class ReviewController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return ReviewResource::collection(
            $request->user()->reviews()->with('product')->latest()->get()
        );
    }

    public function store(StoreReviewRequest $request): JsonResponse
    {
        $user = $request->user();
        $productId = (int) $request->validated('product_id');

        // Solo puede reseñar quien compró (y pagó) el producto.
        $purchased = $user->orders()
            ->whereIn('status', OrderStatus::paidStates())
            ->whereHas('items.variant', fn ($q) => $q->where('product_id', $productId))
            ->exists();

        if (! $purchased) {
            throw ValidationException::withMessages([
                'product_id' => 'Solo puedes reseñar productos que hayas comprado.',
            ]);
        }

        // Queda pendiente de moderación (approved = false) hasta que el admin la apruebe.
        $review = $user->reviews()->create($request->validated());

        return (new ReviewResource($review->load('product')))->response()->setStatusCode(201);
    }
}
