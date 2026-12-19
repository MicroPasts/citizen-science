<?php

namespace App\Livewire\Pulse;

use App\Pulse\ApiUsage;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Gate;
use Laravel\Pulse\Facades\Pulse;
use Laravel\Pulse\Livewire\Card;

class ApiRequests extends Card
{
    public function render(): View
    {
        Gate::authorize('viewPulse');

        [$requests, $time, $runAt] = $this->remember(function () {
            // Pulse's aggregate() reads keys from individual entries; these records have only buckets.
            return Pulse::ignore(fn () => ApiUsage::query($this->periodAsInterval())
                ->limit(100)
                ->get()
                ->map(ApiUsage::decode(...)));
        });

        return view('livewire.pulse.api-requests', compact('requests', 'time', 'runAt'));
    }
}
