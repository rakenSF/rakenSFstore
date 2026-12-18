<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DocumentLookupException;
use App\Services\DocumentLookupService;
use Illuminate\Http\JsonResponse;

/** Autocompletado de formularios: nombre por DNI y razón social/dirección por RUC. */
class DocumentLookupController extends Controller
{
    public function person(string $dni, DocumentLookupService $lookup): JsonResponse
    {
        return $this->respond(fn () => $lookup->person($dni));
    }

    public function company(string $ruc, DocumentLookupService $lookup): JsonResponse
    {
        return $this->respond(fn () => $lookup->company($ruc));
    }

    private function respond(callable $resolve): JsonResponse
    {
        try {
            return response()->json(['data' => $resolve()]);
        } catch (DocumentLookupException $e) {
            return response()->json(['message' => $e->getMessage()], $e->status);
        }
    }
}
