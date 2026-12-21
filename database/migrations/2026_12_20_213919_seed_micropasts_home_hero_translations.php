<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $translations = [
            'en' => [
                'home.theme.hero.eyebrow' => 'Power high quality research',
                'home.theme.hero.title' => 'Help us fuel the research of museums and heritage institutions',
                'home.theme.hero.description' => 'A collaborative open-source citizen science powered project, built on a partnership between volunteers and professionals.',
                'home.theme.hero.explore_cta' => 'Explore Projects',
                'home.theme.hero.launch_cta' => 'Launch a Project',
            ],
            'es' => [
                'home.theme.hero.eyebrow' => 'Impulsa la investigación de calidad',
                'home.theme.hero.title' => 'Ayúdanos a impulsar la investigación de museos e instituciones patrimoniales',
                'home.theme.hero.description' => 'Un proyecto colaborativo de ciencia ciudadana de código abierto, basado en la colaboración entre voluntarios y profesionales.',
                'home.theme.hero.explore_cta' => 'Explorar proyectos',
                'home.theme.hero.launch_cta' => 'Crear un proyecto',
            ],
            'fr' => [
                'home.theme.hero.eyebrow' => 'Soutenez une recherche de qualité',
                'home.theme.hero.title' => 'Aidez-nous à soutenir la recherche des musées et des institutions patrimoniales',
                'home.theme.hero.description' => 'Un projet collaboratif de science citoyenne open source, fondé sur un partenariat entre bénévoles et professionnels.',
                'home.theme.hero.explore_cta' => 'Explorer les projets',
                'home.theme.hero.launch_cta' => 'Lancer un projet',
            ],
            'de' => [
                'home.theme.hero.eyebrow' => 'Hochwertige Forschung ermöglichen',
                'home.theme.hero.title' => 'Helfen Sie uns, die Forschung von Museen und Kulturerbeinstitutionen voranzubringen',
                'home.theme.hero.description' => 'Ein gemeinschaftliches Open-Source-Citizen-Science-Projekt, das auf der Zusammenarbeit von Freiwilligen und Fachleuten basiert.',
                'home.theme.hero.explore_cta' => 'Projekte erkunden',
                'home.theme.hero.launch_cta' => 'Projekt starten',
            ],
            'it' => [
                'home.theme.hero.eyebrow' => 'Sostieni la ricerca di qualità',
                'home.theme.hero.title' => 'Aiutaci a sostenere la ricerca di musei e istituzioni culturali',
                'home.theme.hero.description' => 'Un progetto collaborativo open source di scienza partecipata, fondato sulla collaborazione tra volontari e professionisti.',
                'home.theme.hero.explore_cta' => 'Esplora i progetti',
                'home.theme.hero.launch_cta' => 'Avvia un progetto',
            ],
            'el' => [
                'home.theme.hero.eyebrow' => 'Υποστηρίξτε την ποιοτική έρευνα',
                'home.theme.hero.title' => 'Βοηθήστε μας να στηρίξουμε την έρευνα μουσείων και φορέων πολιτιστικής κληρονομιάς',
                'home.theme.hero.description' => 'Ένα συνεργατικό έργο επιστήμης πολιτών ανοιχτού κώδικα, βασισμένο στη συνεργασία εθελοντών και επαγγελματιών.',
                'home.theme.hero.explore_cta' => 'Εξερεύνηση έργων',
                'home.theme.hero.launch_cta' => 'Δημιουργία έργου',
            ],
            'ar' => [
                'home.theme.hero.eyebrow' => 'ادعم بحثًا عالي الجودة',
                'home.theme.hero.title' => 'ساعدنا في دعم أبحاث المتاحف ومؤسسات التراث',
                'home.theme.hero.description' => 'مشروع تعاوني مفتوح المصدر للعلوم التشاركية، قائم على شراكة بين المتطوعين والمتخصصين.',
                'home.theme.hero.explore_cta' => 'استكشف المشاريع',
                'home.theme.hero.launch_cta' => 'أطلق مشروعًا',
            ],
        ];

        $now = now();
        foreach ($translations as $locale => $values) {
            foreach ($values as $key => $value) {
                DB::table('site_content_translations')->insertOrIgnore([
                    'key' => $key,
                    'locale' => $locale,
                    'value' => $value,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('site_content_translations')->where('key', 'like', 'home.theme.hero.%')
            ->whereNull('updated_by')
            ->delete();
    }
};
