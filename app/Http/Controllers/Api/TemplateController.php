<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TemplateController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'templates' => [
                [
                    'id' => 'iiif_annotator',
                    'name' => '2D IIIF Region Annotator (W3C)',
                    'description' => 'Draw bounding boxes on IIIF canvases and emit W3C Web Annotation FragmentSelector records.',
                    'expected_task_fields' => ['image_url', 'iiif_service', 'iiif_info_json', 'canvas_id', 'question'],
                ],
                [
                    'id' => 'heritage_3d',
                    'name' => '3D GLB / Gaussian Splat Viewer',
                    'description' => 'Review GLB/GLTF meshes and .ply/.spz/.splat/.ksplat/.sog/.rad Gaussian Splats with paradata.',
                    'expected_task_fields' => ['model_url', 'splat_url', 'title', 'question'],
                ],
                [
                    'id' => 'bronze_age_index',
                    'name' => 'MicroPasts: Bronze Age Index',
                    'description' => 'Structured archival index card transcription (adaptable field schema).',
                    'expected_task_fields' => ['image_url', 'url_b', 'question'],
                ],
                [
                    'id' => 'middle_east_postcards',
                    'name' => 'MicroPasts: Middle East Postcards',
                    'description' => 'Rotatable postcard viewer with date, address, message, and translation fields.',
                    'expected_task_fields' => ['image_url', 'url_b', 'question'],
                ],
                [
                    'id' => 'horsfield',
                    'name' => 'MicroPasts: Horsfield Archive',
                    'description' => 'Archival photograph tagging with multi-select vocabularies, Pleiades places, and interactive GeoMapPicker.',
                    'expected_task_fields' => ['image_url', 'url_b', 'question'],
                ],
                [
                    'id' => 'image_classification',
                    'name' => 'Image Classification',
                    'description' => 'Fast multi-button image triage with customizable choice buttons.',
                    'expected_task_fields' => ['image_url', 'question', 'choices'],
                ],
                [
                    'id' => 'custom_html',
                    'name' => 'Custom HTML / JS Presenter',
                    'description' => 'Sandboxed iframe presenter using window.CITSCI_TASK, window.citsciSave(answer), and window.citsciSkip() (with legacy PyBossa aliases).',
                    'expected_task_fields' => ['*'],
                ],
            ],
            'supported_field_types' => ['text', 'textarea', 'select', 'multiselect', 'geopoint'],
        ]);
    }
}
