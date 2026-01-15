import { expect, type Page } from "@playwright/test";

export class StreamsPage {
    constructor(private readonly page: Page) {}

    // Navigation
    async goto() {
        await this.page.goto("/settings/streams");
    }

    // Stream creation
    async startCreateStream() {
        await this.page.getByRole("button", { name: /create new stream/i }).click();
    }

    async createStream(name: string) {
        await this.startCreateStream();
        await this.fillStreamName(name);
        await this.saveStream();
        await expect(this.page.getByText(name)).toBeVisible();
    }

    async fillStreamName(name: string) {
        await this.page.getByPlaceholder("Stream name").fill(name);
    }

    async saveStream() {
        await this.page.getByRole("button", { name: "Save" }).click();
    }

    async cancelStream() {
        await this.page.getByRole("button", { name: "Cancel" }).click();
    }

    // Stream editing
    async editStream(streamName: string) {
        await this.page.getByText(streamName).locator("..").getByRole("button", { name: "Edit" }).click();
    }

    async editFirstStream() {
        await this.page.getByRole("button", { name: "Edit" }).first().click();
    }

    async updateStreamName(oldName: string, newName: string) {
        const nameInput = this.page.locator('input').filter({ hasText: oldName });
        await nameInput.clear();
        await nameInput.fill(newName);
    }

    // Stream deletion
    async deleteStream(streamName: string) {
        await this.page.getByText(streamName).locator("..").getByRole("button", { name: "Delete" }).click();
        await this.confirmDelete();
    }

    async deleteFirstStream() {
        await this.page.getByRole("button", { name: "Delete" }).first().click();
        await this.confirmDelete();
    }

    async confirmDelete() {
        await this.page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    }

    async cancelDelete() {
        await this.page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    }

    // Substream management
    async addSubstream() {
        await this.page.getByRole("button", { name: /add substream/i }).click();
    }

    async fillSubstreamDetails(name: string, rtspUrl: string) {
        await this.page.getByPlaceholder("Substream name").last().fill(name);
        await this.page.getByPlaceholder("RTSP URL").last().fill(rtspUrl);
    }

    async removeLastSubstream() {
        await this.page.getByRole("button", { name: "Remove" }).last().click();
    }

    async createStreamWithSubstreams(streamName: string, substreams: Array<{name: string, url: string}>) {
        await this.startCreateStream();
        await this.fillStreamName(streamName);

        for (const substream of substreams) {
            await this.addSubstream();
            await this.fillSubstreamDetails(substream.name, substream.url);
        }

        await this.saveStream();
        await expect(this.page.getByText(streamName)).toBeVisible();
    }

    // Assertions and verifications
    async expectStreamExists(name: string) {
        await expect(this.page.getByText(name)).toBeVisible();
    }

    async expectStreamNotExists(name: string) {
        await expect(this.page.getByText(name)).not.toBeVisible();
    }

    async expectSubstreamCount(count: number) {
        const countText = count === 1 ? "1 substream" : `${count} substreams`;
        await expect(this.page.getByText(countText)).toBeVisible();
    }

    async expectSaveButtonEnabled() {
        await expect(this.page.getByRole("button", { name: "Save" })).toBeEnabled();
    }

    async expectSaveButtonDisabled() {
        await expect(this.page.getByRole("button", { name: "Save" })).toBeDisabled();
    }

    async expectInEditMode() {
        await expect(this.page.getByRole("button", { name: "Save" })).toBeVisible();
        await expect(this.page.getByRole("button", { name: "Cancel" })).toBeVisible();
    }

    async expectNotInEditMode() {
        await expect(this.page.getByRole("button", { name: /create new stream/i })).toBeVisible();
    }

    // Utilities
    async getStreamCount(): Promise<number> {
        const streams = await this.page.getByRole("button", { name: "Edit" }).count();
        return streams;
    }

    async isStreamEditing(): Promise<boolean> {
        const saveButton = await this.page.getByRole("button", { name: "Save" }).isVisible();
        return saveButton;
    }

    async waitForStreamLoad() {
        // Wait for either the create button or a stream to be visible
        await Promise.race([
            this.page.getByRole("button", { name: /create new stream/i }).waitFor(),
            this.page.getByText(/no streams/i).waitFor().catch(() => {})
        ]);
    }
}
