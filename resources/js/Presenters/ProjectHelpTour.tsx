import React from 'react';
import { driver, DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';

export interface CustomHelpStep {
    element?: string;
    title: string;
    description: string;
}

interface Props {
    projectName: string;
    goalDescription?: string | null;
    customSteps?: CustomHelpStep[] | null;
}

export default function ProjectHelpTour({ projectName, goalDescription, customSteps }: Props) {
    const startTour = () => {
        const defaultSteps: DriveStep[] = [
            {
                element: '#tour-project-header',
                popover: {
                    title: `Welcome to ${projectName}`,
                    description:
                        goalDescription ||
                        'This guided tour walks you through how to contribute to this open-heritage crowdsourcing project.',
                },
            },
            {
                element: '#tour-presenter-stage',
                popover: {
                    title: 'Interactive Task Workspace',
                    description:
                        'Inspect the source image, IIIF canvas, or 3D model on the left, then complete the structured fields or place W3C annotations on the right. Use Submit to save your work and automatically load the next task, or Skip if you are unsure.',
                },
            },
        ];

        const steps: DriveStep[] =
            customSteps && customSteps.length > 0
                ? customSteps.map((s) => ({
                      element: s.element || undefined,
                      popover: {
                          title: s.title,
                          description: s.description,
                      },
                  }))
                : defaultSteps;

        const tour = driver({
            showProgress: true,
            animate: true,
            allowClose: true,
            steps,
        });

        tour.drive();
    };

    return (
        <button
            type="button"
            onClick={startTour}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#f59e0b] text-[#0f172b] border border-[#f59e0b] hover:bg-[#fcbb00] cursor-pointer transition"
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>Guided Tour</span>
        </button>
    );
}
