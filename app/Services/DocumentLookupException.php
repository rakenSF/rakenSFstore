<?php

namespace App\Services;

use RuntimeException;

/** Error de la consulta de DNI/RUC, con el código HTTP que debe devolver la API. */
class DocumentLookupException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status)
    {
        parent::__construct($message);
    }

    public static function notConfigured(): self
    {
        return new self('La consulta de DNI y RUC aún no está configurada. Completa los datos manualmente.', 503);
    }

    public static function invalid(string $message): self
    {
        return new self($message, 422);
    }

    public static function notFound(string $document): self
    {
        return new self("No encontramos datos para ese {$document}. Revisa el número o complétalos manualmente.", 404);
    }

    public static function unavailable(): self
    {
        return new self('El servicio de consulta no responde en este momento. Completa los datos manualmente.', 503);
    }
}
