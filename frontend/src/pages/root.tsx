import type { PropsWithChildren, ReactNode } from "react";
import { useState } from "react";
import { AppBar, Box, Drawer, IconButton, List, ListItemButton, ListItemText, Toolbar } from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import { Outlet, useLocation, Link as RouterLink } from "react-router-dom";
import { Container, Stack, Typography } from "@mui/material";

export type PageProps = PropsWithChildren<{
    title?: ReactNode;
    actions?: ReactNode;
    maxWidth?: "xs" | "sm" | "md" | "lg" | "xl";
}>;

export type CardDisplayMode = "view" | "edit" | "create";

export function Page({
                         title,
                         actions,
                         maxWidth = "lg",
                         children,
                     }: PageProps) {
    return (
        <Container maxWidth={maxWidth} sx={{ py: 3 }}>
            <Stack spacing={3}>
                {(title || actions) && (
                    <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={2}
                    >
                        {title && (
                            <Typography variant="h5" component="h1">
                                {title}
                            </Typography>
                        )}
                        {actions}
                    </Stack>
                )}

                {children}
            </Stack>
        </Container>
    );
}

export function RootLayout() {
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();

    return (
        <Box sx={{ minHeight: "100vh" }}>
            <AppBar position="sticky" elevation={0}>
                <Toolbar>
                    <IconButton
                        edge="start"
                        color="inherit"
                        aria-label="open navigation menu"
                        onClick={() => setOpen(true)}
                        sx={{ mr: 1 }}
                    >
                        <MenuIcon />
                    </IconButton>

                    <Typography variant="h6" component="div">
                        Winston NVR
                    </Typography>
                </Toolbar>
            </AppBar>

            <Drawer
                open={open}
                onClose={() => setOpen(false)}
                PaperProps={{ sx: { width: 280 } }}
            >
                <List>
                    <ListItemButton
                        component={RouterLink}
                        to="/summary"
                        selected={pathname.startsWith("/summary")}
                        onClick={() => setOpen(false)}
                    >
                        <ListItemText primary="Summary" />
                    </ListItemButton>

                    <ListItemButton
                        component={RouterLink}
                        to="/settings"
                        selected={pathname.startsWith("/settings")}
                        onClick={() => setOpen(false)}
                    >
                        <ListItemText primary="Settings" />
                    </ListItemButton>
                </List>
            </Drawer>

            <Outlet />
        </Box>
    );
}