<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class InviteRequestController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $adminEmail = (string) config('mail.admin_email');
        if ($adminEmail !== '') {
            $body = implode("\n", [
                'A new closed-beta invite request has been submitted:',
                '',
                "Name: {$validated['name']}",
                "Email: {$validated['email']}",
                'Reason / Affiliation: ' . ($validated['reason'] ?: '—'),
                '',
                'Generate an invite at: ' . route('admin.invites.index'),
            ]);

            Mail::raw($body, function ($message) use ($adminEmail, $validated) {
                $message->to($adminEmail)
                    ->replyTo($validated['email'], $validated['name'])
                    ->subject("MicroPasts Beta Invite Request: {$validated['name']}");
            });
        }

        return back()->with('success', 'Your invite request has been sent. We will be in touch soon.');
    }
}
