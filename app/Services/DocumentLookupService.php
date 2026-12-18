<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Consulta de DNI (RENIEC) y RUC (SUNAT) a través de un proveedor autorizado.
 * Proveedores: "decolecta" (antes apis.net.pe) o "apiperu" (apiperu.dev), con token en .env.
 * Los resultados se guardan en caché para no repetir consultas (y no gastar la cuota).
 */
class DocumentLookupService
{
    private const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

    /**
     * @return array{document_number: string, first_names: string, last_names: string, full_name: string, display_name: string}
     */
    public function person(string $dni): array
    {
        if (! preg_match('/^\d{8}$/', $dni)) {
            throw DocumentLookupException::invalid('El DNI debe tener 8 dígitos.');
        }

        return $this->cached("dni:{$dni}", fn () => $this->provider() === 'apiperu'
            ? $this->personFromApiPeru($dni)
            : $this->personFromDecolecta($dni));
    }

    /**
     * @return array{ruc: string, name: string, address: ?string, status: ?string, condition: ?string, department: ?string, province: ?string, district: ?string, ubigeo: ?string, is_active: bool}
     */
    public function company(string $ruc): array
    {
        if (! self::isValidRuc($ruc)) {
            throw DocumentLookupException::invalid('El RUC no es válido. Revisa los 11 dígitos.');
        }

        return $this->cached("ruc:{$ruc}", fn () => $this->provider() === 'apiperu'
            ? $this->companyFromApiPeru($ruc)
            : $this->companyFromDecolecta($ruc));
    }

    /** RUC de 11 dígitos con prefijo válido y dígito verificador (módulo 11). */
    public static function isValidRuc(string $ruc): bool
    {
        if (! preg_match('/^(10|15|16|17|20)\d{9}$/', $ruc)) {
            return false;
        }

        $sum = 0;
        foreach (self::RUC_WEIGHTS as $i => $weight) {
            $sum += (int) $ruc[$i] * $weight;
        }

        $check = 11 - ($sum % 11);
        $check = match ($check) {
            10 => 0,
            11 => 1,
            default => $check,
        };

        return $check === (int) $ruc[10];
    }

    private function provider(): string
    {
        return (string) config('services.peru_lookup.provider', 'decolecta');
    }

    /** Guarda solo las consultas exitosas; los errores se vuelven a intentar la próxima vez. */
    private function cached(string $key, callable $resolve): array
    {
        $cacheKey = "document-lookup:{$this->provider()}:{$key}";

        if (is_array($hit = Cache::get($cacheKey))) {
            return $hit;
        }

        $result = $resolve();
        Cache::put($cacheKey, $result, now()->addDays((int) config('services.peru_lookup.cache_days', 30)));

        return $result;
    }

    private function request(string $method, string $url, array $data): Response
    {
        $token = (string) config('services.peru_lookup.token');

        if ($token === '') {
            throw DocumentLookupException::notConfigured();
        }

        try {
            $client = Http::withToken($token)
                ->acceptJson()
                ->timeout((int) config('services.peru_lookup.timeout', 8));

            return $method === 'post' ? $client->post($url, $data) : $client->get($url, $data);
        } catch (ConnectionException) {
            throw DocumentLookupException::unavailable();
        }
    }

    /** Errores comunes de los proveedores: no encontrado, token inválido, cuota o servicio caído. */
    private function ensureFound(Response $response, string $document): void
    {
        if ($response->successful()) {
            return;
        }

        throw match (true) {
            in_array($response->status(), [400, 404, 422], true) => DocumentLookupException::notFound($document),
            in_array($response->status(), [401, 403], true) => new DocumentLookupException('El token de consulta DNI/RUC no es válido. Revísalo en la configuración.', 503),
            $response->status() === 429 => new DocumentLookupException('Se agotó la cuota de consultas del mes. Completa los datos manualmente.', 503),
            default => DocumentLookupException::unavailable(),
        };
    }

    // ---------- Decolecta (antes apis.net.pe) ----------

    private function personFromDecolecta(string $dni): array
    {
        $response = $this->request('get', 'https://api.decolecta.com/v1/reniec/dni', ['numero' => $dni]);
        $this->ensureFound($response, 'DNI');
        $data = $response->json();

        if (blank($data['first_name'] ?? null)) {
            throw DocumentLookupException::notFound('DNI');
        }

        return $this->formatPerson(
            $dni,
            (string) $data['first_name'],
            trim(($data['first_last_name'] ?? '').' '.($data['second_last_name'] ?? '')),
        );
    }

    private function companyFromDecolecta(string $ruc): array
    {
        $response = $this->request('get', 'https://api.decolecta.com/v1/sunat/ruc', ['numero' => $ruc]);
        $this->ensureFound($response, 'RUC');
        $data = $response->json();

        if (blank($data['razon_social'] ?? null)) {
            throw DocumentLookupException::notFound('RUC');
        }

        return $this->formatCompany($ruc, $data['razon_social'], $data['direccion'] ?? null, $data['estado'] ?? null, $data['condicion'] ?? null,
            $data['departamento'] ?? null, $data['provincia'] ?? null, $data['distrito'] ?? null, $data['ubigeo'] ?? null);
    }

    // ---------- apiperu.dev ----------

    private function personFromApiPeru(string $dni): array
    {
        $response = $this->request('post', 'https://api.apiperu.dev/dni', ['dni' => $dni]);
        $this->ensureFound($response, 'DNI');
        $data = $response->json('data') ?? [];

        if (! $response->json('success') || blank($data['nombres'] ?? null)) {
            throw DocumentLookupException::notFound('DNI');
        }

        return $this->formatPerson(
            $dni,
            (string) $data['nombres'],
            trim(($data['apellido_paterno'] ?? '').' '.($data['apellido_materno'] ?? '')),
        );
    }

    private function companyFromApiPeru(string $ruc): array
    {
        $response = $this->request('post', 'https://api.apiperu.dev/ruc', ['ruc' => $ruc]);
        $this->ensureFound($response, 'RUC');
        $data = $response->json('data') ?? [];

        if (! $response->json('success') || blank($data['nombre_o_razon_social'] ?? null)) {
            throw DocumentLookupException::notFound('RUC');
        }

        return $this->formatCompany($ruc, $data['nombre_o_razon_social'], $data['direccion'] ?? null, $data['estado'] ?? null,
            $data['condicion'] ?? null, $data['departamento'] ?? null, $data['provincia'] ?? null, $data['distrito'] ?? null, null);
    }

    // ---------- Formato común ----------

    private function formatPerson(string $dni, string $firstNames, string $lastNames): array
    {
        $firstNames = trim(preg_replace('/\s+/', ' ', $firstNames));
        $lastNames = trim(preg_replace('/\s+/', ' ', $lastNames));
        $fullName = trim("{$firstNames} {$lastNames}");

        return [
            'document_number' => $dni,
            'first_names' => $firstNames,
            'last_names' => $lastNames,
            'full_name' => $fullName,
            // Para formularios: "Roxana Karina Delgado Huamani".
            'display_name' => mb_convert_case(mb_strtolower($fullName), MB_CASE_TITLE, 'UTF-8'),
        ];
    }

    private function formatCompany(string $ruc, string $name, ?string $address, ?string $status, ?string $condition,
        ?string $department, ?string $province, ?string $district, ?string $ubigeo): array
    {
        $clean = fn (?string $v) => ($v = trim((string) preg_replace('/\s+/', ' ', (string) $v))) === '' || $v === '-' ? null : $v;
        $title = fn (?string $v) => $v === null ? null : mb_convert_case(mb_strtolower($v), MB_CASE_TITLE, 'UTF-8');

        return [
            'ruc' => $ruc,
            'name' => $clean($name),
            'address' => $clean($address),
            'status' => $clean($status),
            'condition' => $clean($condition),
            'department' => $this->matchDepartment($clean($department)),
            'province' => $title($clean($province)),
            'district' => $title($clean($district)),
            'ubigeo' => $clean($ubigeo),
            'is_active' => strtoupper((string) $status) === 'ACTIVO' && strtoupper((string) $condition) === 'HABIDO',
        ];
    }

    /** "LIMA" → "Lima", "ANCASH" → "Áncash": el mismo texto que usan los formularios de dirección. */
    private function matchDepartment(?string $department): ?string
    {
        if ($department === null) {
            return null;
        }

        $needle = Str::lower(Str::ascii($department));

        foreach (config('store.departments', []) as $option) {
            if (Str::lower(Str::ascii($option)) === $needle) {
                return $option;
            }
        }

        return mb_convert_case(mb_strtolower($department), MB_CASE_TITLE, 'UTF-8');
    }
}
