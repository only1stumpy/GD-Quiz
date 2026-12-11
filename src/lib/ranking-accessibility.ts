import type { DndContext, KeyboardCoordinateGetter, UniqueIdentifier } from "@dnd-kit/core";
import { hasSortableData } from "@dnd-kit/sortable";
import type { ComponentProps } from "react";
import type { AppLocale } from "../i18n/locales";
import type { LevelData } from "../types/level";

type Copy = {
    up: string; down: string; drag: string; instructions: string;
    start: string; over: string; end: string; cancel: string;
};

const copy: Record<AppLocale, Copy> = {
    en: {
        up: "Move {name} up", down: "Move {name} down", drag: "Reorder {name}, position {rank}",
        instructions: "Use Up or Down to move one position, or press Space to start dragging, Up or Down to move, and Space to drop. Press Escape to cancel.",
        start: "Picked up {name}, position {rank}.", over: "{name}, position {rank}.",
        end: "{name} moved to position {rank}.", cancel: "Movement of {name} cancelled.",
    },
    ru: {
        up: "Переместить {name} вверх", down: "Переместить {name} вниз", drag: "Изменить позицию: {name}, место {rank}",
        instructions: "Стрелки вверх и вниз перемещают на одно место. Для перетаскивания нажмите Пробел, перемещайте стрелками, затем снова нажмите Пробел. Escape отменяет действие.",
        start: "Выбран уровень {name}, место {rank}.", over: "{name}, место {rank}.",
        end: "{name}: новое место {rank}.", cancel: "Перемещение уровня {name} отменено.",
    },
    es: {
        up: "Subir {name}", down: "Bajar {name}", drag: "Reordenar {name}, posición {rank}",
        instructions: "Usa las flechas arriba o abajo para mover una posición. Para arrastrar, pulsa Espacio, mueve con las flechas y suelta con Espacio. Pulsa Escape para cancelar.",
        start: "Seleccionaste {name}, posición {rank}.", over: "{name}, posición {rank}.",
        end: "{name} se movió a la posición {rank}.", cancel: "Movimiento de {name} cancelado.",
    },
    pt: {
        up: "Mover {name} para cima", down: "Mover {name} para baixo", drag: "Reordenar {name}, posição {rank}",
        instructions: "Use as setas para mover uma posição. Para arrastar, pressione Espaço, mova com as setas e solte com Espaço. Pressione Esc para cancelar.",
        start: "{name} selecionado, posição {rank}.", over: "{name}, posição {rank}.",
        end: "{name} foi movido para a posição {rank}.", cancel: "Movimento de {name} cancelado.",
    },
    pl: {
        up: "Przesuń {name} w górę", down: "Przesuń {name} w dół", drag: "Zmień kolejność: {name}, miejsce {rank}",
        instructions: "Strzałki przesuwają o jedno miejsce. Aby przeciągnąć, naciśnij Spację, przesuń strzałkami i upuść Spacją. Esc anuluje.",
        start: "Wybrano {name}, miejsce {rank}.", over: "{name}, miejsce {rank}.",
        end: "{name}: nowe miejsce {rank}.", cancel: "Anulowano przesuwanie {name}.",
    },
    de: {
        up: "{name} nach oben schieben", down: "{name} nach unten schieben", drag: "{name} verschieben, Platz {rank}",
        instructions: "Mit Pfeil nach oben oder unten verschiebst du um einen Platz. Zum Ziehen drücke die Leertaste, bewege mit den Pfeiltasten und drücke erneut die Leertaste. Escape bricht ab.",
        start: "{name} aufgenommen, Platz {rank}.", over: "{name}, Platz {rank}.",
        end: "{name} wurde auf Platz {rank} verschoben.", cancel: "Verschieben von {name} abgebrochen.",
    },
    tr: {
        up: "{name} seviyesini yukarı taşı", down: "{name} seviyesini aşağı taşı", drag: "{name} seviyesini sırala, sıra {rank}",
        instructions: "Yukarı ve aşağı oklarıyla bir sıra taşıyabilirsin. Sürüklemek için Boşluk tuşuna bas, oklarla taşı ve Boşluk tuşuyla bırak. İptal etmek için Esc tuşuna bas.",
        start: "{name} seçildi, sıra {rank}.", over: "{name}, sıra {rank}.",
        end: "{name} seviyesi {rank}. sıraya taşındı.", cancel: "{name} seviyesini taşıma iptal edildi.",
    },
    id: {
        up: "Pindahkan {name} ke atas", down: "Pindahkan {name} ke bawah", drag: "Urutkan {name}, posisi {rank}",
        instructions: "Gunakan panah atas atau bawah untuk memindahkan satu posisi. Untuk menyeret, tekan Spasi, pindahkan dengan tombol panah, lalu tekan Spasi lagi. Tekan Escape untuk membatalkan.",
        start: "{name} dipilih, posisi {rank}.", over: "{name}, posisi {rank}.",
        end: "{name} dipindahkan ke posisi {rank}.", cancel: "Pemindahan {name} dibatalkan.",
    },
};

export function rankingText(locale: AppLocale, key: keyof Copy, name: string, rank?: number) {
    return copy[locale][key].replace(/\{(name|rank)\}/g, (_, field) => field === "name" ? name : String(rank ?? ""));
}

export function rankingAccessibility(
    locale: AppLocale,
    watched: Pick<LevelData, "id" | "name">[],
): NonNullable<ComponentProps<typeof DndContext>["accessibility"]> {
    const positions = new Map<UniqueIdentifier, {name: string; index: number}>();
    watched.forEach(({id, name}, index) => positions.set(id, {name, index}));
    return {
        screenReaderInstructions: {draggable: copy[locale].instructions},
        announcements: {
            onDragStart({active}) {
                const item = positions.get(active.id);
                return item && rankingText(locale, "start", item.name, item.index + 1);
            },
            onDragOver({active, over}) {
                const item = positions.get(active.id);
                const target = over && positions.get(over.id);
                return item && target ? rankingText(locale, "over", item.name, target.index + 1) : undefined;
            },
            onDragEnd({active, over}) {
                const item = positions.get(active.id);
                if (!item) return;
                const target = over && positions.get(over.id);
                return target
                    ? rankingText(locale, "end", item.name, target.index + 1)
                    : rankingText(locale, "cancel", item.name);
            },
            onDragCancel({active}) {
                const item = positions.get(active.id);
                return item && rankingText(locale, "cancel", item.name);
            },
        },
    };
}

// The quiz is a single ordered list. Follow its logical neighbors and place
// the dragged card's center on the target, even when expanded video cards
// make the rows very different heights.
export const rankingKeyboardCoordinates: KeyboardCoordinateGetter = (event, {context}) => {
    const delta = event.code === "ArrowUp" ? -1 : event.code === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    const {active, over, collisionRect, droppableRects} = context;
    if (!active || !collisionRect || !hasSortableData(active)) return;
    const items = active.data.current.sortable.items;
    const index = items.indexOf(over?.id ?? active.id);
    if (index < 0) return;
    const id = items[index + delta];
    if (id === undefined) return;
    const target = droppableRects.get(id);
    if (!target) return;
    return {
        x: target.left + (target.width - collisionRect.width) / 2,
        y: target.top + (target.height - collisionRect.height) / 2,
    };
};