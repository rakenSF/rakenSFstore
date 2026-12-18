<?php

namespace App\Http\Resources;

use App\Models\Banner;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Banner */
class BannerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $size = config("store.banners.{$this->placement}");

        return [
            'id' => $this->id,
            'placement' => $this->placement,
            'title' => $this->title,
            'link' => $this->link,
            'image' => $this->imageUrl(),
            'image_mobile' => $this->mobileImageUrl(),
            'width' => $size['width'] ?? null,
            'height' => $size['height'] ?? null,
            'position' => $this->position,
            'active' => $this->active,
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
        ];
    }
}
