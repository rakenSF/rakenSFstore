<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\NewsletterRequest;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\JsonResponse;

class NewsletterController extends Controller
{
    /** Suscribe un correo. Repetir la suscripción no es un error ni revela si ya existía. */
    public function store(NewsletterRequest $request): JsonResponse
    {
        NewsletterSubscriber::firstOrCreate(['email' => $request->validated('email')]);

        return response()->json(['message' => '¡Gracias por suscribirte! Te enviaremos nuestras mejores ofertas.']);
    }
}
