<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BrandResource;
use App\Http\Resources\CategoryResource;
use App\Models\Brand;
use App\Models\Category;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CategoryController extends Controller
{
    /** Árbol de categorías (raíces con sus subcategorías). */
    public function index(): AnonymousResourceCollection
    {
        $categories = Category::whereNull('parent_id')
            ->with(['children' => fn ($q) => $q->orderBy('name')->with('children')])
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }

    public function brands(): AnonymousResourceCollection
    {
        $brands = Brand::withCount(['products' => fn ($q) => $q->where('active', true)])
            ->orderBy('name')
            ->get();

        return BrandResource::collection($brands);
    }
}
