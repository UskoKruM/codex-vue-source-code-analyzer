export class StreamingLineCounter {
    private readonly decoder = new TextDecoder("utf-8", { fatal: false });
    private currentLineHasContent = false;
    private lineCount = 0;
    private finished = false;

    push(data: Uint8Array): void {
        if (this.finished) {
            throw new Error("No se puede añadir contenido después de finalizar el conteo.");
        }
        this.consume(this.decoder.decode(data, { stream: true }));
    }

    finish(): number {
        if (!this.finished) {
            this.consume(this.decoder.decode());
            if (this.currentLineHasContent) {
                this.lineCount += 1;
            }
            this.finished = true;
        }
        return this.lineCount;
    }

    private consume(content: string): void {
        for (const character of content) {
            if (character === "\n") {
                if (this.currentLineHasContent) {
                    this.lineCount += 1;
                }
                this.currentLineHasContent = false;
            } else if (!this.currentLineHasContent && character.trim().length > 0) {
                this.currentLineHasContent = true;
            }
        }
    }
}

export function countNonBlankLines(content: string): number {
    let lines = 0;
    let currentLineHasContent = false;

    for (const character of content) {
        if (character === "\n") {
            if (currentLineHasContent) {
                lines += 1;
            }
            currentLineHasContent = false;
        } else if (!currentLineHasContent && character.trim().length > 0) {
            currentLineHasContent = true;
        }
    }

    return lines + (currentLineHasContent ? 1 : 0);
}
