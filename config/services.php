<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'payments' => [
        // Métodos habilitados, separados por coma: simulado (tarjeta de prueba), yape, plin, transferencia.
        'methods' => array_filter(array_map('trim', explode(',', (string) env('PAYMENT_METHODS', 'simulado')))),
        // Secreto para verificar la firma HMAC de los webhooks.
        'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET'),
    ],

    // Consulta de DNI (RENIEC) y RUC (SUNAT) para autocompletar formularios.
    'peru_lookup' => [
        'provider' => env('PERU_LOOKUP_PROVIDER', 'decolecta'), // decolecta | apiperu
        'token' => env('PERU_LOOKUP_TOKEN'),
        'timeout' => (int) env('PERU_LOOKUP_TIMEOUT', 8),
        'cache_days' => (int) env('PERU_LOOKUP_CACHE_DAYS', 30),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
