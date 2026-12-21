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
                'home.hero.title' => 'Turn collective insight into structured research data',
                'home.hero.description' => 'Launch micro-tasking projects in minutes. Import tasks from Museum APIs, IIIF, Linked Art, CSV, or Google Docs & Sheets.',
                'home.intro.eyebrow' => 'MicroPasts Crowdsourcing',
                'home.intro.title' => 'Open Heritage Crowdsourcing Projects',
                'home.intro.description' => 'Explore active citizen science projects from museums, archives, and archaeological research teams. Filter by task type or open license, transcribe historic records, annotate IIIF images, or review 3D heritage models — every contribution is published openly for research.',
                'home.projects.title' => 'Published Projects',
                'home.projects.description' => 'Filter by presenter type, open license, or keyword to find a project.',
                'home.projects.empty_title' => 'No matching projects found',
                'home.projects.empty_description' => 'Try adjusting your filters or clearing the search query.',
            ],
            'es' => [
                'home.hero.title' => 'Convierte el conocimiento colectivo en datos de investigación estructurados',
                'home.hero.description' => 'Pon en marcha proyectos de microtareas en minutos. Importa tareas desde API de museos, IIIF, Linked Art, CSV o Google Docs y Hojas de cálculo.',
                'home.intro.eyebrow' => 'Crowdsourcing de MicroPasts',
                'home.intro.title' => 'Proyectos de crowdsourcing para el patrimonio abierto',
                'home.intro.description' => 'Explora proyectos activos de ciencia ciudadana de museos, archivos y equipos de investigación arqueológica. Filtra por tipo de tarea o licencia abierta, transcribe documentos históricos, anota imágenes IIIF o revisa modelos 3D del patrimonio: cada contribución se publica de forma abierta para la investigación.',
                'home.projects.title' => 'Proyectos publicados',
                'home.projects.description' => 'Filtra por tipo de presentador, licencia abierta o palabra clave para encontrar un proyecto.',
                'home.projects.empty_title' => 'No se encontraron proyectos que coincidan',
                'home.projects.empty_description' => 'Prueba a ajustar los filtros o borrar la búsqueda.',
            ],
            'fr' => [
                'home.hero.title' => 'Transformez les connaissances collectives en données de recherche structurées',
                'home.hero.description' => 'Lancez des projets de micro-tâches en quelques minutes. Importez des tâches depuis des API de musées, IIIF, Linked Art, CSV ou Google Docs et Sheets.',
                'home.intro.eyebrow' => 'Production participative MicroPasts',
                'home.intro.title' => 'Projets participatifs sur le patrimoine ouvert',
                'home.intro.description' => 'Explorez les projets actifs de science citoyenne des musées, archives et équipes de recherche archéologique. Filtrez par type de tâche ou licence ouverte, transcrivez des documents historiques, annotez des images IIIF ou examinez des modèles patrimoniaux 3D : chaque contribution est publiée ouvertement pour la recherche.',
                'home.projects.title' => 'Projets publiés',
                'home.projects.description' => 'Filtrez par type de présentation, licence ouverte ou mot-clé pour trouver un projet.',
                'home.projects.empty_title' => 'Aucun projet correspondant',
                'home.projects.empty_description' => 'Essayez de modifier les filtres ou d’effacer la recherche.',
            ],
            'de' => [
                'home.hero.title' => 'Gemeinsames Wissen in strukturierte Forschungsdaten verwandeln',
                'home.hero.description' => 'Starten Sie Microtasking-Projekte in wenigen Minuten. Importieren Sie Aufgaben aus Museums-APIs, IIIF, Linked Art, CSV oder Google Docs und Tabellen.',
                'home.intro.eyebrow' => 'MicroPasts Crowdsourcing',
                'home.intro.title' => 'Crowdsourcing-Projekte für offenes Kulturerbe',
                'home.intro.description' => 'Entdecken Sie aktive Citizen-Science-Projekte von Museen, Archiven und archäologischen Forschungsteams. Filtern Sie nach Aufgabentyp oder offener Lizenz, transkribieren Sie historische Aufzeichnungen, annotieren Sie IIIF-Bilder oder prüfen Sie 3D-Kulturerbemodelle – jeder Beitrag wird offen für die Forschung veröffentlicht.',
                'home.projects.title' => 'Veröffentlichte Projekte',
                'home.projects.description' => 'Filtern Sie nach Präsentationstyp, offener Lizenz oder Suchbegriff, um ein Projekt zu finden.',
                'home.projects.empty_title' => 'Keine passenden Projekte gefunden',
                'home.projects.empty_description' => 'Passen Sie die Filter an oder löschen Sie die Suchanfrage.',
            ],
            'it' => [
                'home.hero.title' => 'Trasforma la conoscenza collettiva in dati di ricerca strutturati',
                'home.hero.description' => 'Avvia progetti di micro-task in pochi minuti. Importa attività da API di musei, IIIF, Linked Art, CSV o Google Documenti e Fogli.',
                'home.intro.eyebrow' => 'Crowdsourcing MicroPasts',
                'home.intro.title' => 'Progetti di crowdsourcing per il patrimonio aperto',
                'home.intro.description' => 'Esplora i progetti attivi di scienza partecipata di musei, archivi e gruppi di ricerca archeologica. Filtra per tipo di attività o licenza aperta, trascrivi documenti storici, annota immagini IIIF o esamina modelli 3D del patrimonio: ogni contributo viene pubblicato apertamente per la ricerca.',
                'home.projects.title' => 'Progetti pubblicati',
                'home.projects.description' => 'Filtra per tipo di presentatore, licenza aperta o parola chiave per trovare un progetto.',
                'home.projects.empty_title' => 'Nessun progetto corrispondente',
                'home.projects.empty_description' => 'Prova a modificare i filtri o a cancellare la ricerca.',
            ],
            'el' => [
                'home.hero.title' => 'Μετατρέψτε τη συλλογική γνώση σε δομημένα ερευνητικά δεδομένα',
                'home.hero.description' => 'Ξεκινήστε έργα μικρο-εργασιών σε λίγα λεπτά. Εισαγάγετε εργασίες από API μουσείων, IIIF, Linked Art, CSV ή Google Docs και Sheets.',
                'home.intro.eyebrow' => 'Συμμετοχική εργασία MicroPasts',
                'home.intro.title' => 'Έργα συμμετοχικής εργασίας για την ανοιχτή πολιτιστική κληρονομιά',
                'home.intro.description' => 'Εξερευνήστε ενεργά έργα επιστήμης πολιτών από μουσεία, αρχεία και ομάδες αρχαιολογικής έρευνας. Φιλτράρετε ανά τύπο εργασίας ή ανοιχτή άδεια, μεταγράψτε ιστορικά αρχεία, σχολιάστε εικόνες IIIF ή ελέγξτε τρισδιάστατα μοντέλα πολιτιστικής κληρονομιάς — κάθε συμβολή δημοσιεύεται ανοιχτά για έρευνα.',
                'home.projects.title' => 'Δημοσιευμένα έργα',
                'home.projects.description' => 'Φιλτράρετε κατά τύπο παρουσιαστή, ανοιχτή άδεια ή λέξη-κλειδί για να βρείτε ένα έργο.',
                'home.projects.empty_title' => 'Δεν βρέθηκαν αντίστοιχα έργα',
                'home.projects.empty_description' => 'Δοκιμάστε να προσαρμόσετε τα φίλτρα ή να καθαρίσετε την αναζήτηση.',
            ],
            'ar' => [
                'home.hero.title' => 'حوّل المعرفة الجماعية إلى بيانات بحثية منظّمة',
                'home.hero.description' => 'أطلق مشاريع المهام المصغّرة خلال دقائق. استورد المهام من واجهات برمجة المتاحف وIIIF وLinked Art وCSV أو مستندات وجداول Google.',
                'home.intro.eyebrow' => 'المشاركة الجماعية في MicroPasts',
                'home.intro.title' => 'مشاريع المشاركة الجماعية للتراث المفتوح',
                'home.intro.description' => 'استكشف مشاريع العلوم التشاركية النشطة من المتاحف والأرشيفات وفرق البحث الأثري. صفِّ حسب نوع المهمة أو الترخيص المفتوح، وانسخ السجلات التاريخية، وأضف تعليقات توضيحية إلى صور IIIF، أو راجع نماذج التراث ثلاثية الأبعاد — تُنشر كل مساهمة علنًا لأغراض البحث.',
                'home.projects.title' => 'المشاريع المنشورة',
                'home.projects.description' => 'صفِّ حسب نوع العرض أو الترخيص المفتوح أو كلمة البحث للعثور على مشروع.',
                'home.projects.empty_title' => 'لم يتم العثور على مشاريع مطابقة',
                'home.projects.empty_description' => 'جرّب تعديل عوامل التصفية أو مسح استعلام البحث.',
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
        DB::table('site_content_translations')->where('key', 'like', 'home.%')
            ->whereNull('updated_by')
            ->delete();
    }
};
