<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\BannerRequest;
use App\Http\Resources\BannerResource;
use App\Models\Banner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class BannerController extends Controller
{
    /** Todos los banners (también inactivos o vencidos) y los tamaños exigidos por ubicación. */
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => BannerResource::collection(Banner::orderBy('placement')->orderBy('position')->orderBy('id')->get()),
            'sizes' => config('store.banners'),
            'category_image' => config('store.category_image'),
        ]);
    }

    public function store(BannerRequest $request): JsonResponse
    {
        $data = $request->validated();

        $banner = new Banner(collect($data)->except(['image', 'image_mobile'])->all());
        $banner->position = (int) Banner::where('placement', $data['placement'])->max('position') + 1;
        $banner->image_path = $request->file('image')->store('banners', 'public');
        $banner->image_mobile_path = $request->file('image_mobile')?->store('banners', 'public');
        $this->saveOrDiscardFiles($banner, [$banner->image_path, $banner->image_mobile_path]);

        return (new BannerResource($banner))->response()->setStatusCode(201);
    }

    /** Se envía por POST (multipart) para poder reemplazar las imágenes. */
    public function update(BannerRequest $request, Banner $banner): BannerResource
    {
        $data = $request->validated();
        $banner->fill(collect($data)->except(['image', 'image_mobile'])->all());

        $oldFiles = [];
        $newFiles = [];
        if ($request->hasFile('image')) {
            $oldFiles[] = $banner->image_path;
            $banner->image_path = $newFiles[] = $request->file('image')->store('banners', 'public');
            // Si cambia la imagen principal sin nueva versión móvil, la anterior ya no corresponde.
            $oldFiles[] = $banner->image_mobile_path;
            $banner->image_mobile_path = $newFiles[] = $request->file('image_mobile')?->store('banners', 'public');
        } elseif ($request->hasFile('image_mobile')) {
            $oldFiles[] = $banner->image_mobile_path;
            $banner->image_mobile_path = $newFiles[] = $request->file('image_mobile')->store('banners', 'public');
        }

        $this->saveOrDiscardFiles($banner, $newFiles);
        Storage::disk('public')->delete(array_filter($oldFiles));

        return new BannerResource($banner);
    }

    /** Nuevo orden dentro de una ubicación: ids en el orden en que deben mostrarse. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array', 'max:50'],
            'ids.*' => ['integer', 'exists:banners,id'],
        ])['ids'];

        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $position => $id) {
                Banner::whereKey($id)->update(['position' => $position]);
            }
        });

        return $this->index();
    }

    public function destroy(Banner $banner): JsonResponse
    {
        $banner->deleteFiles();
        $banner->delete();

        return response()->json(null, 204);
    }

    /**
     * Guarda el banner; si falla, borra las imágenes recién subidas para no dejar archivos huérfanos.
     *
     * @param  list<?string>  $newFiles
     */
    private function saveOrDiscardFiles(Banner $banner, array $newFiles): void
    {
        try {
            $banner->save();
        } catch (Throwable $e) {
            Storage::disk('public')->delete(array_filter($newFiles));

            throw $e;
        }
    }
}
