<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $translations = [
            'es' => [
                'home.hero.title' => 'Convierte el conocimiento colectivo en datos de investigación estructurados',
                'home.hero.description' => 'Lanza proyectos de microtareas en minutos. Importa tareas desde API de museos, IIIF, Linked Art, CSV o Google Docs y Hojas de cálculo.',
                'home.theme.hero.eyebrow' => 'Impulsa una investigación de alta calidad',
                'home.theme.hero.title' => 'Ayúdanos a impulsar la investigación de museos e instituciones patrimoniales',
                'home.theme.hero.description' => 'Un proyecto colaborativo de ciencia ciudadana de código abierto, basado en una colaboración entre voluntarios y profesionales.',
                'home.theme.hero.explore_cta' => 'Explorar proyectos',
                'home.theme.hero.launch_cta' => 'Lanzar un proyecto',
            ],
            'fr' => [
                'home.hero.title' => 'Transformez les connaissances collectives en données de recherche structurées',
                'home.hero.description' => 'Lancez des projets de micro-tâches en quelques minutes. Importez des tâches depuis des API de musées, IIIF, Linked Art, CSV ou Google Docs et Sheets.',
                'home.theme.hero.eyebrow' => 'Soutenez une recherche de haute qualité',
                'home.theme.hero.title' => 'Aidez-nous à soutenir la recherche des musées et des institutions du patrimoine',
                'home.theme.hero.description' => 'Un projet collaboratif de science citoyenne open source, fondé sur un partenariat entre bénévoles et professionnels.',
                'home.theme.hero.explore_cta' => 'Explorer les projets',
                'home.theme.hero.launch_cta' => 'Lancer un projet',
            ],
            'de' => [
                'home.hero.title' => 'Gemeinsame Erkenntnisse in strukturierte Forschungsdaten verwandeln',
                'home.hero.description' => 'Starten Sie Projekte mit Mikrotasks in wenigen Minuten. Importieren Sie Aufgaben aus Museums-APIs, IIIF, Linked Art, CSV oder Google Docs und Sheets.',
                'home.theme.hero.eyebrow' => 'Hochwertige Forschung ermöglichen',
                'home.theme.hero.title' => 'Helfen Sie uns, die Forschung von Museen und Kulturerbeinstitutionen voranzubringen',
                'home.theme.hero.description' => 'Ein gemeinschaftliches Open-Source-Projekt der Citizen Science, das auf einer Partnerschaft zwischen Freiwilligen und Fachleuten beruht.',
                'home.theme.hero.explore_cta' => 'Projekte erkunden',
                'home.theme.hero.launch_cta' => 'Projekt starten',
            ],
            'it' => [
                'home.hero.title' => 'Trasforma la conoscenza collettiva in dati di ricerca strutturati',
                'home.hero.description' => 'Avvia progetti di micro-attività in pochi minuti. Importa attività da API di musei, IIIF, Linked Art, CSV o Google Documenti e Fogli.',
                'home.theme.hero.eyebrow' => 'Sostieni una ricerca di alta qualità',
                'home.theme.hero.title' => 'Aiutaci ad alimentare la ricerca di musei e istituzioni culturali',
                'home.theme.hero.description' => 'Un progetto collaborativo open source di scienza partecipata, basato su una collaborazione tra volontari e professionisti.',
                'home.theme.hero.explore_cta' => 'Esplora i progetti',
                'home.theme.hero.launch_cta' => 'Avvia un progetto',
            ],
            'el' => [
                'home.hero.title' => 'Μετατρέψτε τη συλλογική γνώση σε δομημένα ερευνητικά δεδομένα',
                'home.hero.description' => 'Ξεκινήστε έργα μικροεργασιών σε λίγα λεπτά. Εισαγάγετε εργασίες από API μουσείων, IIIF, Linked Art, CSV ή Google Docs και Sheets.',
                'home.theme.hero.eyebrow' => 'Υποστηρίξτε την έρευνα υψηλής ποιότητας',
                'home.theme.hero.title' => 'Βοηθήστε μας να στηρίξουμε την έρευνα μουσείων και φορέων πολιτιστικής κληρονομιάς',
                'home.theme.hero.description' => 'Ένα συνεργατικό έργο επιστήμης πολιτών ανοιχτού κώδικα, βασισμένο σε μια συνεργασία εθελοντών και επαγγελματιών.',
                'home.theme.hero.explore_cta' => 'Εξερευνήστε έργα',
                'home.theme.hero.launch_cta' => 'Ξεκινήστε ένα έργο',
            ],
            'ar' => [
                'home.hero.title' => 'حوّل الرؤى الجماعية إلى بيانات بحثية منظّمة',
                'home.hero.description' => 'أطلق مشاريع المهام المصغّرة خلال دقائق. استورد المهام من واجهات برمجة المتاحف وIIIF وLinked Art وCSV أو مستندات وجداول Google.',
                'home.theme.hero.eyebrow' => 'ادعم بحثًا عالي الجودة',
                'home.theme.hero.title' => 'ساعدنا في دفع عجلة أبحاث المتاحف ومؤسسات التراث',
                'home.theme.hero.description' => 'مشروع تعاوني مفتوح المصدر للعلوم التشاركية، قائم على شراكة بين المتطوعين والمتخصصين.',
                'home.theme.hero.explore_cta' => 'استكشف المشاريع',
                'home.theme.hero.launch_cta' => 'أطلق مشروعًا',
            ],
        ];

        foreach ($translations as $locale => $values) {
            foreach ($values as $key => $value) {
                DB::table('site_content_translations')
                    ->where('locale', $locale)
                    ->where('key', $key)
                    ->whereNull('updated_by')
                    ->update(['value' => $value, 'updated_at' => now()]);
            }
        }

        foreach (array_keys(config('citsci.locales')) as $locale) {
            Cache::forget("site-content:home:{$locale}");
            Cache::forget("site-content:v2:home:{$locale}");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // System-seeded translations were intentionally refined in place.
    }
};
