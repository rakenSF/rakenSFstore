<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ProductImagesRequest;
use App\Http\Resources\ProductImageResource;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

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

    /**
     * Nuevo orden de las imágenes del producto: la primera es la portada.
     * Recibe los ids en el orden deseado; deben ser todas las imágenes del producto.
     */
    public function reorder(Request $request, Product $product): AnonymousResourceCollection
    {
        $ids = $request->validate([
            'ids' => ['required', 'array', 'max:50'],
            'ids.*' => ['integer', 'distinct'],
        ])['ids'];

        $current = $product->images()->pluck('id')->all();
        if (array_diff($ids, $current) || array_diff($current, $ids)) {
            throw ValidationException::withMessages(['ids' => 'Envía todas las imágenes del producto, sin agregar otras.']);
        }

        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $position => $id) {
                ProductImage::whereKey($id)->update(['position' => $position]);
            }
        });

        return ProductImageResource::collection($product->images()->get());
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
