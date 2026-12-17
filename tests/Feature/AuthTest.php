<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_always_creates_a_cliente_even_if_role_is_sent(): void
    {
        $res = $this->postJson('/api/register', [
            'name' => 'Ana',
            'email' => 'ANA@test.com',
            'password' => 'secreto123',
            'password_confirmation' => 'secreto123',
            'role' => 'super_admin',
            'active' => false,
        ]);

        $res->assertCreated()
            ->assertJsonPath('user.role', 'cliente')
            ->assertJsonPath('user.email', 'ana@test.com')
            ->assertJsonStructure(['token']);

        $user = User::firstWhere('email', 'ana@test.com');
        $this->assertSame(Role::Cliente, $user->role);
        $this->assertTrue($user->active);
    }

    public function test_register_validates_input(): void
    {
        $this->postJson('/api/register', ['email' => 'no-es-email', 'password' => '123'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_login_logout_and_current_user(): void
    {
        $user = User::factory()->create(['email' => 'a@test.com']);

        $token = $this->postJson('/api/login', ['email' => 'a@test.com', 'password' => 'password'])
            ->assertOk()
            ->json('token');

        $this->withToken($token)->getJson('/api/user')->assertOk()->assertJsonPath('id', $user->id);
        $this->withToken($token)->postJson('/api/logout')->assertOk();

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_login_rejects_bad_credentials_and_inactive_users(): void
    {
        User::factory()->create(['email' => 'a@test.com']);
        User::factory()->inactive()->create(['email' => 'b@test.com']);

        $this->postJson('/api/login', ['email' => 'a@test.com', 'password' => 'mala'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->postJson('/api/login', ['email' => 'b@test.com', 'password' => 'password'])
            ->assertForbidden();
    }

    public function test_login_is_rate_limited(): void
    {
        User::factory()->create(['email' => 'a@test.com']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => 'a@test.com', 'password' => 'mala'])->assertUnprocessable();
        }

        $this->postJson('/api/login', ['email' => 'a@test.com', 'password' => 'mala'])->assertStatus(429);
    }

    public function test_admin_routes_require_super_admin(): void
    {
        $this->getJson('/api/admin/reports')->assertUnauthorized();

        $this->actingAs(User::factory()->create())
            ->getJson('/api/admin/reports')->assertForbidden();

        $this->actingAs(User::factory()->admin()->create())
            ->getJson('/api/admin/reports')->assertOk();
    }
}
