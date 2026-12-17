<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ProductImagesRequest;
use App\Http\Resources\ProductImageResource;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductImageController extends Controller
{
    public function store(ProductImagesRequest $request, Product $product): JsonResponse
    {
        $position = (int) $product->images()->max('position');
        $created = [];

        foreach ($request->file('images') as $file) {
            // store() genera un nombre aleatorio: nunca se usa el nombre que envía el cliente.
            $path = $file->store("products/{$product->id}", 'public');
            $created[] = $product->images()->create(['path' => $path, 'position' => ++$position]);
        }

        return ProductImageResource::collection(collect($created))->response()->setStatusCode(201);
    }

    public function destroy(ProductImage $image): JsonResponse
    {
        if (! Str::startsWith($image->path, ['http://', 'https://'])) {
            Storage::disk('public')->delete($image->path);
        }

        $image->delete();

        return response()->json(null, 204);
    }
}
