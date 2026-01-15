import { createBrowserRouter, Navigate } from "react-router-dom";
import { SummaryPage } from "@/pages/summary/page";
import { StreamDetailPage } from "@/pages/stream/page";
import { SettingsLayout } from "@/pages/settings/layout";
import { SettingsStreamsPage } from "@/pages/settings/streams/page";
import {RootLayout} from "@/pages/root.tsx";

export const router = createBrowserRouter([{
    element: <RootLayout />,
    children: [
        { path: "/", element: <Navigate to="/summary" replace /> },
        { path: "/summary", element: <SummaryPage /> },
        { path: "/stream/:streamId", element: <StreamDetailPage /> },
        {
            path: "/settings",
            element: <SettingsLayout />,
            children: [
                { index: true, element: <Navigate to="streams" replace /> },
                { path: "streams", element: <SettingsStreamsPage /> },
                // later: { path: "recording", element: <settingsRecordingPage /> },
            ],
        },
    ]
}]);