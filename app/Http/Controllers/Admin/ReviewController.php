<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\ModerateReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReviewController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $reviews = Review::with(['user', 'product'])
            ->when($request->has('approved'), fn ($q) => $q->where('approved', $request->boolean('approved')))
            ->latest('id')
            ->paginate($request->perPage());

        return ReviewResource::collection($reviews);
    }

    public function update(ModerateReviewRequest $request, Review $review): ReviewResource
    {
        $review->approved = $request->boolean('approved');
        $review->save();

        return new ReviewResource($review->load(['user', 'product']));
    }

    public function destroy(Review $review): JsonResponse
    {
        $review->delete();

        return response()->json(null, 204);
    }
}
