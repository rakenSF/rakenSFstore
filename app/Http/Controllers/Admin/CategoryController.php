<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Support\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class CategoryController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return CategoryResource::collection(
            Category::with('parent')->withCount('products')->orderBy('name')->get()
        );
    }

    public function store(CategoryRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] ??= Slug::unique(Category::class, $data['name']);

        $category = Category::create($data);

        return (new CategoryResource($category->load('parent')))->response()->setStatusCode(201);
    }

    public function update(CategoryRequest $request, Category $category): CategoryResource
    {
        $data = $request->validated();
        if (empty($data['slug'])) {
            unset($data['slug']);
        }

        $category->update($data);

        return new CategoryResource($category->load('parent'));
    }

    public function destroy(Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            return response()->json([
                'message' => 'La categoría tiene productos. Muévelos a otra categoría antes de eliminarla.',
            ], 409);
        }

        // Las subcategorías quedan como categorías raíz (FK nullOnDelete).
        $category->delete();

        if ($category->image_path) {
            Storage::disk('public')->delete($category->image_path);
        }

        return response()->json(null, 204);
    }
}
