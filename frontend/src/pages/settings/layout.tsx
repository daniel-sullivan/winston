import { Outlet, useLocation, Link as RouterLink } from "react-router-dom";
import { Tabs, Tab } from "@mui/material";
import { Page } from "@/pages/root.tsx";

function useTabValue() {
    const { pathname } = useLocation();
    if (pathname.startsWith("/settings/streams")) return "streams";
    // if (pathname.startsWith("/settings/recording")) return "recording";
    return "streams";
}

export function SettingsLayout() {
    const value = useTabValue();

    return (
        <Page title="Settings">
            <Tabs value={value}>
                <Tab
                    label="Streams"
                    value="streams"
                    component={RouterLink}
                    to="/settings/streams"
                />
                {/* later */}
                {/* <Tab label="Recording" value="recording" component={RouterLink} to="/settings/recording" /> */}
            </Tabs>

            <Outlet />
        </Page>
    );
}