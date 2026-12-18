<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BannerResource;
use App\Models\Banner;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BannerController extends Controller
{
    /** Banners vigentes para la portada, opcionalmente de una sola ubicación (?placement=hero). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $placement = $request->query('placement');

        $banners = Banner::visible()
            ->when(is_string($placement) && config("store.banners.{$placement}"), fn ($q) => $q->where('placement', $placement))
            ->get();

        return BannerResource::collection($banners);
    }
}
