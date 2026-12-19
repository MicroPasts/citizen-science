<x-pulse::card :cols="$cols" :rows="$rows" :class="$class">
    <x-pulse::card-header
        name="API Requests"
        x-bind:title="`Time: {{ number_format($time) }}ms; Run at: ${formatDate('{{ $runAt }}')};`"
        details="Top 100 groups, past {{ $this->periodForHumans() }}"
    >
        <x-slot:icon>
            <x-pulse::icons.arrows-left-right />
        </x-slot:icon>
        <x-slot:actions>
            <a href="{{ route('admin.api_usage.export', ['period' => $this->period ?? '1_hour']) }}" class="text-sm font-semibold text-gray-600 dark:text-gray-300 underline">Export CSV</a>
        </x-slot:actions>
    </x-pulse::card-header>

    <x-pulse::scroll :expand="$expand" wire:poll.5s="">
        @if ($requests->isEmpty())
            <x-pulse::no-results />
        @else
            <x-pulse::table>
                <x-pulse::thead>
                    <tr>
                        <x-pulse::th>User</x-pulse::th>
                        <x-pulse::th>Method</x-pulse::th>
                        <x-pulse::th>Route</x-pulse::th>
                        <x-pulse::th>Status</x-pulse::th>
                        <x-pulse::th class="text-right">Count</x-pulse::th>
                    </tr>
                </x-pulse::thead>
                <tbody>
                    @foreach ($requests as $request)
                        <tr wire:key="{{ md5(json_encode($request)) }}">
                            <x-pulse::td>{{ $request['user'] === null ? 'Guest' : 'User #'.$request['user'] }}</x-pulse::td>
                            <x-pulse::td><x-pulse::http-method-badge :method="$request['method']" /></x-pulse::td>
                            <x-pulse::td><code>{{ $request['route'] }}</code></x-pulse::td>
                            <x-pulse::td>{{ $request['status'] }}</x-pulse::td>
                            <x-pulse::td numeric>{{ number_format($request['count']) }}</x-pulse::td>
                        </tr>
                    @endforeach
                </tbody>
            </x-pulse::table>
        @endif
    </x-pulse::scroll>
</x-pulse::card>
