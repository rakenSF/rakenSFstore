<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CategoryImageRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Support\Facades\Storage;
use Throwable;

/** Imagen de la tarjeta de cada categoría en la portada (se gestiona desde el módulo de banners). */
class CategoryImageController extends Controller
{
    public function store(CategoryImageRequest $request, Category $category): CategoryResource
    {
        $old = $category->image_path;
        $category->image_path = $request->file('image')->store('categories', 'public');

        try {
            $category->save();
        } catch (Throwable $e) {
            Storage::disk('public')->delete($category->image_path);

            throw $e;
        }

        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return new CategoryResource($category);
    }

    public function destroy(Category $category): CategoryResource
    {
        if ($category->image_path) {
            Storage::disk('public')->delete($category->image_path);
            $category->image_path = null;
            $category->save();
        }

        return new CategoryResource($category);
    }
}
