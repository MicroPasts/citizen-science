<?php

namespace App\Http\Controllers;

use App\Services\ReverbStatusService;
use Inertia\Inertia;
use Inertia\Response;

class AdminReverbController extends Controller
{
    public function index(ReverbStatusService $reverb): Response
    {
        abort_unless(request()->user()?->isAdmin(), 403);

        return Inertia::render('Admin/Reverb', [
            'reverb' => $reverb->status(),
        ]);
    }
}
