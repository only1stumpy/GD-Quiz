import assert from "node:assert/strict";
import { test } from "node:test";
import { rankingKeyboardCoordinates, rankingText } from "../src/lib/ranking-accessibility.ts";

type CoordinatesContext = Parameters<typeof rankingKeyboardCoordinates>[1]["context"];
type Rect = NonNullable<CoordinatesContext["collisionRect"]>;
function box(left: number, top: number, width: number, height: number): Rect {
    return {left, top, width, height, right: left + width, bottom: top + height};
}

function move(code: string, current?: number) {
    const active = {id: 10, data: {current: {sortable: {index: 0, items: [10, 35, 78], containerId: "ranking"}}}};
    const context = {
        active,
        over: current === undefined ? null : {id: current},
        collisionRect: box(0, 0, 240, 80),
        droppableRects: new Map([
            [10, box(0, 0, 240, 80)],
            [35, box(0, 96, 240, 160)],
            [78, box(0, 272, 240, 70)],
        ]),
    } as CoordinatesContext;
    let prevented = false;
    const event = {code, preventDefault: () => {prevented = true;}} as KeyboardEvent;
    const coords = rankingKeyboardCoordinates(event, {active: 10, currentCoordinates: {x: 0, y: 0}, context});
    return {coords, prevented};
}

test("ranking arrows target the centers of adjacent rows in logical order", () => {
    assert.deepEqual(move("ArrowDown"), {coords: {x: 0, y: 136}, prevented: true});
    assert.deepEqual(move("ArrowDown", 35), {coords: {x: 0, y: 267}, prevented: true});
    assert.deepEqual(move("ArrowUp", 35), {coords: {x: 0, y: 0}, prevented: true});
});

test("ranking arrows respect list boundaries and do not trap other keys", () => {
    assert.deepEqual(move("ArrowUp"), {coords: undefined, prevented: true});
    assert.deepEqual(move("ArrowDown", 78), {coords: undefined, prevented: true});
    assert.deepEqual(move("Tab"), {coords: undefined, prevented: false});
});

test("ranking controls and position announcements include the level's display name", () => {
    assert.equal(rankingText("ru", "down", "Acheron"), "Переместить Acheron вниз");
    assert.equal(rankingText("ru", "end", "Acheron", 2), "Acheron: новое место 2.");
    assert.equal(rankingText("pl", "up", "Acheron"), "Przesuń Acheron w górę");
});