<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\DocumentLookupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DocumentLookupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.peru_lookup.provider' => 'decolecta', 'services.peru_lookup.token' => 'test-token']);
    }

    public function test_dni_returns_names_from_reniec_and_is_cached(): void
    {
        Http::fake(['api.decolecta.com/v1/reniec/dni*' => Http::response([
            'first_name' => 'ROXANA KARINA',
            'first_last_name' => 'DELGADO',
            'second_last_name' => 'HUAMANI',
            'full_name' => 'DELGADO HUAMANI ROXANA KARINA',
            'document_number' => '46027897',
        ])]);

        $this->actingAs(User::factory()->create());

        $this->getJson('/api/lookup/dni/46027897')
            ->assertOk()
            ->assertJsonPath('data.full_name', 'ROXANA KARINA DELGADO HUAMANI')
            ->assertJsonPath('data.display_name', 'Roxana Karina Delgado Huamani');

        $this->getJson('/api/lookup/dni/46027897')->assertOk();

        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => $request->hasHeader('Authorization', 'Bearer test-token')
            && $request['numero'] === '46027897');
    }

    public function test_ruc_returns_company_with_normalized_location(): void
    {
        Http::fake(['api.decolecta.com/v1/sunat/ruc*' => Http::response([
            'razon_social' => 'REXTIE S.A.C.',
            'numero_documento' => '20601030013',
            'estado' => 'ACTIVO',
            'condicion' => 'HABIDO',
            'direccion' => 'AV. JOSE GALVEZ BARRENECHEA NRO 566 INT. 101 URB. CORPAC ',
            'ubigeo' => '150131',
            'distrito' => 'SAN ISIDRO',
            'provincia' => 'LIMA',
            'departamento' => 'LIMA',
        ])]);

        $this->actingAs(User::factory()->create())
            ->getJson('/api/lookup/ruc/20601030013')
            ->assertOk()
            ->assertJsonPath('data.name', 'REXTIE S.A.C.')
            ->assertJsonPath('data.address', 'AV. JOSE GALVEZ BARRENECHEA NRO 566 INT. 101 URB. CORPAC')
            ->assertJsonPath('data.department', 'Lima')
            ->assertJsonPath('data.district', 'San Isidro')
            ->assertJsonPath('data.is_active', true);
    }

    public function test_apiperu_provider_is_supported(): void
    {
        config(['services.peru_lookup.provider' => 'apiperu']);
        Http::fake(['api.apiperu.dev/ruc' => Http::response([
            'success' => true,
            'data' => ['ruc' => '20131312955', 'nombre_o_razon_social' => 'SUPERINTENDENCIA NACIONAL DE ADUANAS', 'estado' => 'ACTIVO', 'condicion' => 'HABIDO', 'direccion' => 'AV. GARCILASO DE LA VEGA NRO. 1472', 'departamento' => 'LIMA'],
        ])]);

        $this->actingAs(User::factory()->create())
            ->getJson('/api/lookup/ruc/20131312955')
            ->assertOk()
            ->assertJsonPath('data.name', 'SUPERINTENDENCIA NACIONAL DE ADUANAS')
            ->assertJsonPath('data.department', 'Lima');

        Http::assertSent(fn ($request) => $request->method() === 'POST' && $request['ruc'] === '20131312955');
    }

    public function test_invalid_numbers_are_rejected_without_calling_the_provider(): void
    {
        Http::fake();
        $this->actingAs(User::factory()->create());

        $this->getJson('/api/lookup/ruc/20601030014')->assertUnprocessable();
        $this->getJson('/api/lookup/dni/1234')->assertUnprocessable();

        Http::assertNothingSent();
        $this->assertTrue(DocumentLookupService::isValidRuc('20601030013'));
        $this->assertTrue(DocumentLookupService::isValidRuc('10466033273'));
    }

    public function test_not_found_and_missing_token_get_clear_errors(): void
    {
        Http::fake(['api.decolecta.com/*' => Http::response(['message' => 'ruc no valido'], 422)]);
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/lookup/ruc/20601030013')
            ->assertNotFound()
            ->assertJsonPath('message', fn ($m) => str_contains($m, 'No encontramos'));

        config(['services.peru_lookup.token' => '']);
        $this->getJson('/api/lookup/dni/46027897')->assertStatus(503);

        // Los invitados también pueden consultar (para comprar sin cuenta).
        auth()->forgetGuards();
        $this->getJson('/api/lookup/dni/46027897')->assertStatus(503);
    }

    public function test_guests_get_a_much_lower_dni_lookup_limit_than_signed_in_users(): void
    {
        Http::fake(['api.decolecta.com/*' => Http::response(['first_name' => 'ANA', 'first_last_name' => 'TORRES', 'second_last_name' => 'RUIZ', 'document_number' => '45678912'])]);

        foreach (range(1, 3) as $i) {
            $this->getJson("/api/lookup/dni/4567891{$i}")->assertOk();
        }
        $this->getJson('/api/lookup/dni/45678919')->assertTooManyRequests();

        $user = User::factory()->create();
        $token = $user->createSessionToken();
        foreach (range(1, 5) as $i) {
            $this->getJson("/api/lookup/dni/1234567{$i}", ['Authorization' => "Bearer {$token}"])->assertOk();
        }
    }
}
