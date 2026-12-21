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
            'en' => ['Search projects…', 'All Project Types', 'All Licenses', 'Newest', 'Most Active', 'Most Tasks', 'project', 'projects', 'Curated by', 'Community', 'Help classify, transcribe, and enrich this research collection.', 'tasks', 'runs', 'Go', 'Clear all filters', 'Contribute', 'Manage'],
            'es' => ['Buscar proyectos…', 'Todos los tipos de proyecto', 'Todas las licencias', 'Más recientes', 'Más activos', 'Más tareas', 'proyecto', 'proyectos', 'Comisariado por', 'Comunidad', 'Ayuda a clasificar, transcribir y enriquecer esta colección de investigación.', 'tareas', 'envíos', 'Ir', 'Borrar todos los filtros', 'Contribuir', 'Gestionar'],
            'fr' => ['Rechercher des projets…', 'Tous les types de projet', 'Toutes les licences', 'Plus récents', 'Plus actifs', 'Plus de tâches', 'projet', 'projets', 'Piloté par', 'Communauté', 'Aidez à classer, transcrire et enrichir cette collection de recherche.', 'tâches', 'contributions', 'Valider', 'Effacer tous les filtres', 'Contribuer', 'Gérer'],
            'de' => ['Projekte suchen…', 'Alle Projekttypen', 'Alle Lizenzen', 'Neueste', 'Aktivste', 'Meiste Aufgaben', 'Projekt', 'Projekte', 'Kuratiert von', 'Community', 'Helfen Sie, diese Forschungssammlung zu klassifizieren, zu transkribieren und anzureichern.', 'Aufgaben', 'Beiträge', 'Los', 'Alle Filter löschen', 'Mitmachen', 'Verwalten'],
            'it' => ['Cerca progetti…', 'Tutti i tipi di progetto', 'Tutte le licenze', 'Più recenti', 'Più attivi', 'Più attività', 'progetto', 'progetti', 'A cura di', 'Comunità', 'Aiuta a classificare, trascrivere e arricchire questa raccolta di ricerca.', 'attività', 'contributi', 'Vai', 'Cancella tutti i filtri', 'Contribuisci', 'Gestisci'],
            'el' => ['Αναζήτηση έργων…', 'Όλοι οι τύποι έργων', 'Όλες οι άδειες', 'Πιο πρόσφατα', 'Πιο ενεργά', 'Περισσότερες εργασίες', 'έργο', 'έργα', 'Επιμέλεια από', 'Κοινότητα', 'Βοηθήστε στην ταξινόμηση, απομαγνητοφώνηση και εμπλουτισμό αυτής της ερευνητικής συλλογής.', 'εργασίες', 'συμβολές', 'Μετάβαση', 'Καθαρισμός όλων των φίλτρων', 'Συμβολή', 'Διαχείριση'],
            'ar' => ['البحث في المشاريع…', 'جميع أنواع المشاريع', 'جميع التراخيص', 'الأحدث', 'الأكثر نشاطًا', 'الأكثر مهامًا', 'مشروع', 'مشاريع', 'بإشراف', 'المجتمع', 'ساعد في تصنيف هذه المجموعة البحثية ونسخها وإثرائها.', 'مهام', 'مساهمات', 'انتقال', 'مسح جميع المرشحات', 'ساهم', 'إدارة'],
        ];
        $keys = [
            'home.filters.search', 'home.filters.all_types', 'home.filters.all_licenses',
            'home.filters.newest', 'home.filters.active', 'home.filters.most_tasks',
            'home.filters.project', 'home.filters.projects', 'home.cards.curated_by',
            'home.cards.community', 'home.cards.description', 'home.cards.tasks',
            'home.cards.runs', 'home.actions.go', 'home.actions.clear',
            'home.actions.contribute', 'home.actions.manage',
        ];
        $now = now();
        foreach ($translations as $locale => $values) {
            foreach (array_combine($keys, $values) as $key => $value) {
                DB::table('site_content_translations')->insertOrIgnore([
                    'key' => $key, 'locale' => $locale, 'value' => $value,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
            Cache::forget("site-content:v3:home:{$locale}");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('site_content_translations')
            ->whereNull('updated_by')
            ->whereIn('key', [
                'home.filters.search', 'home.filters.all_types', 'home.filters.all_licenses',
                'home.filters.newest', 'home.filters.active', 'home.filters.most_tasks',
                'home.filters.project', 'home.filters.projects', 'home.cards.curated_by',
                'home.cards.community', 'home.cards.description', 'home.cards.tasks',
                'home.cards.runs', 'home.actions.go', 'home.actions.clear',
                'home.actions.contribute', 'home.actions.manage',
            ])->delete();
    }
};
