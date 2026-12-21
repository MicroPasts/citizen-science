<?php

namespace Tests\Feature;

use App\Models\SiteContentTranslation;
use App\Models\User;
use App\Services\SiteContentService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SiteContentTranslationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_edits_home_content_translations_and_home_renders_them(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post('/admin/content-translations', [
            'locale' => 'fr',
            'translations' => [
                'home.intro.title' => 'Projets participatifs',
            ],
        ])->assertRedirect('/admin/content-translations?locale=fr')->assertSessionHasNoErrors();

        $this->withSession(['locale' => 'fr'])->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('homeContent', fn ($content): bool => $content['home.intro.title'] === 'Projets participatifs'));
        $this->assertDatabaseHas('site_content_translations', [
            'key' => 'home.intro.title',
            'locale' => 'fr',
            'updated_by' => $admin->id,
        ]);
    }

    public function test_content_translation_falls_back_to_english_and_then_builtin_text(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Cache::flush();
        SiteContentTranslation::where('key', 'home.projects.title')
            ->where('locale', 'fr')
            ->delete();

        $this->actingAs($admin)->post('/admin/content-translations', [
            'locale' => 'en',
            'translations' => [
                'home.projects.title' => 'Featured heritage projects',
            ],
        ])->assertSessionHasNoErrors();

        $content = app(SiteContentService::class)->for('fr');

        $this->assertSame('Featured heritage projects', $content['home.projects.title']);
        $this->assertSame('Aucun projet correspondant', $content['home.projects.empty_title']);
    }

    public function test_seeded_home_content_includes_every_supported_locale(): void
    {
        foreach (['en', 'es', 'fr', 'de', 'it', 'el', 'ar'] as $locale) {
            $this->assertDatabaseHas('site_content_translations', [
                'key' => 'home.intro.title',
                'locale' => $locale,
            ]);
        }
    }

    public function test_english_hero_copy_preserves_the_original_theme_text(): void
    {
        $content = app(SiteContentService::class)->for('en');

        $this->assertSame('Turn collective insight into structured research data', $content['home.hero.title']);
        $this->assertSame('Power high quality research', $content['home.theme.hero.eyebrow']);
        $this->assertSame(
            'Help us fuel the research of museums and heritage institutions',
            $content['home.theme.hero.title']
        );
        $this->assertSame(
            'A collaborative open-source citizen science powered project, built on a partnership between volunteers and professionals.',
            $content['home.theme.hero.description']
        );
    }

    public function test_switching_locale_returns_the_localized_home_content_bundle(): void
    {
        $this->post('/locale', ['locale' => 'fr'])
            ->assertRedirect();

        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('homeContent', fn ($content): bool => $content['home.theme.hero.eyebrow'] === 'Soutenez une recherche de haute qualité'
                && $content['home.theme.hero.title'] === 'Aidez-nous à soutenir la recherche des musées et des institutions du patrimoine'));
    }

    public function test_home_content_cache_includes_theme_hero_keys_for_primary_locales(): void
    {
        foreach ([
            'es' => 'Ayúdanos a impulsar la investigación de museos e instituciones patrimoniales',
            'fr' => 'Aidez-nous à soutenir la recherche des musées et des institutions du patrimoine',
            'de' => 'Helfen Sie uns, die Forschung von Museen und Kulturerbeinstitutionen voranzubringen',
        ] as $locale => $expected) {
            Cache::forget("site-content:v2:home:{$locale}");
            $this->assertSame(
                $expected,
                app(SiteContentService::class)->for($locale)['home.theme.hero.title']
            );
        }
    }

    public function test_home_action_labels_are_seeded_by_locale(): void
    {
        $this->assertSame('Contribuer', app(SiteContentService::class)->for('fr')['home.actions.contribute']);
        $this->assertSame('Contribuir', app(SiteContentService::class)->for('es')['home.actions.contribute']);
        $this->assertSame('Mitwirken', app(SiteContentService::class)->for('de')['home.actions.contribute']);
    }

    public function test_home_action_labels_use_the_language_json_catalogue(): void
    {
        $this->assertSame('Mitwirken', app(SiteContentService::class)->for('de')['home.actions.contribute']);
        $this->assertSame('Aller', app(SiteContentService::class)->for('fr')['home.actions.go']);
        $this->assertSame('Limpiar todo', app(SiteContentService::class)->for('es')['home.actions.clear']);
    }

    public function test_admin_content_editor_prefills_seeded_and_json_translations(): void
    {
        $entries = collect(app(SiteContentService::class)->translationsForEditor('fr'))->keyBy('key');

        $this->assertSame(
            'Soutenez une recherche de haute qualité',
            $entries['home.theme.hero.eyebrow']['value']
        );
        $this->assertSame('Contribuer', $entries['home.actions.contribute']['value']);
    }

    public function test_admin_interface_translations_are_editable_with_locale_defaults(): void
    {
        $entries = collect(app(SiteContentService::class)->translationsForEditor('fr'))->keyBy('key');

        $this->assertArrayHasKey('interface.admin.nav.users', $entries);
        $this->assertNotSame('', $entries['interface.admin.nav.users']['value']);
        $this->assertArrayHasKey('interface.badge.admin.title', $entries);
    }

    public function test_content_editor_discovers_shared_non_admin_interface_strings(): void
    {
        $entries = collect(app(SiteContentService::class)->translationsForEditor('fr'))->keyBy('key');

        $this->assertArrayHasKey('interface.nav.projects', $entries);
        $this->assertArrayHasKey('interface.support.title', $entries);
        $this->assertArrayHasKey('interface.footer.cookie_preferences', $entries);
    }

    public function test_editor_excludes_generated_ui_keys_from_the_manual_catalogue(): void
    {
        $entries = app(SiteContentService::class)->translationsForEditor('en');

        $this->assertCount(
            0,
            array_filter($entries, fn (array $entry): bool => str_starts_with($entry['interface_key'] ?? '', 'ui.')
                && ! str_starts_with($entry['interface_key'] ?? '', 'ui.pages.admin.')
                && ! str_starts_with($entry['interface_key'] ?? '', 'ui.components.admin.'))
        );
        $this->assertLessThan(500, count($entries));
    }

    public function test_editor_keeps_admin_page_ui_translations(): void
    {
        $entries = collect(app(SiteContentService::class)->translationsForEditor('fr'))->keyBy('key');

        $this->assertArrayHasKey('interface.ui.pages.admin.reverb.online.c3e839', $entries);
        $this->assertSame('Online', $entries['interface.ui.pages.admin.reverb.online.c3e839']['label']);
    }

    public function test_admin_action_override_is_shared_with_the_interface_translation_bundle(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post('/admin/content-translations', [
            'locale' => 'fr',
            'translations' => ['home.actions.contribute' => 'Participer'],
        ])->assertSessionHasNoErrors();

        $this->withSession(['locale' => 'fr'])->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('i18n.translations', fn ($translations): bool => $translations['project.contribute'] === 'Participer'));
    }

    public function test_only_admins_can_edit_content_and_invalid_locales_are_rejected(): void
    {
        $this->get('/admin/content-translations')->assertRedirect('/login');
        $this->actingAs(User::factory()->create(['role' => 'volunteer']))
            ->get('/admin/content-translations')
            ->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->post('/admin/content-translations', [
                'locale' => 'xx',
                'translations' => ['home.intro.title' => 'Invalid'],
            ])
            ->assertSessionHasErrors('locale');
    }
}
