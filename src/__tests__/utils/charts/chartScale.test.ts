import { describe, expect, it } from 'vitest';

import {
	axisStep,
	axisTicks,
	heightPercent,
	linePoints,
	MAX_STEPS,
	pointTicks,
	xPosition,
} from '@/utils/charts/chartScale';

describe('axisStep', () => {
	it.each([
		[47, 10],
		[50, 10],
		[5, 1],
		[8, 2],
		// 2.5 would fit it in 5 steps, but isn't whole: 5 is the next
		[12, 5],
		// 20 would take 6 steps
		[113, 25],
		[61, 20],
		[1200, 250],
		[0, 1],
	])('counts %s in steps of %s', (max, step) => {
		expect(axisStep(max)).toBe(step);
	});

	it(`fits the largest value in ${MAX_STEPS} steps or fewer`, () => {
		for (const max of [1, 9, 47, 99, 101, 333, 4999]) {
			expect(Math.ceil(max / axisStep(max))).toBeLessThanOrEqual(MAX_STEPS);
		}
	});

	it('gives a step of 1 for what isn’t a number, rather than looping', () => {
		expect(axisStep(Number.NaN)).toBe(1);
		expect(axisStep(Number.POSITIVE_INFINITY)).toBe(1);
	});
});

describe('axisTicks', () => {
	it('marks 0, then each step, to the first at or above the largest value', () => {
		expect(axisTicks(47)).toEqual([0, 10, 20, 30, 40, 50]);
		expect(axisTicks(113)).toEqual([0, 25, 50, 75, 100, 125]);
	});

	it('ends on the largest value when it’s round', () => {
		expect(axisTicks(50)).toEqual([0, 10, 20, 30, 40, 50]);
	});

	it('still has one step with nothing above 0, so the chart has a height', () => {
		expect(axisTicks(0)).toEqual([0, 1]);
		expect(axisTicks(Number.NaN)).toEqual([0, 1]);
	});
});

describe('pointTicks', () => {
	it('numbers the points from 1, every round step, up to the last', () => {
		expect(pointTicks(45)).toEqual([10, 20, 30, 40]);
		expect(pointTicks(7)).toEqual([2, 4, 6]);
		expect(pointTicks(3)).toEqual([1, 2, 3]);
	});
});

describe('xPosition', () => {
	it('puts the first point on the left edge and the last on the right', () => {
		expect(xPosition(0, 5)).toBe(0);
		expect(xPosition(2, 5)).toBe(50);
		expect(xPosition(4, 5)).toBe(100);
	});

	it('puts a lone point on the left edge, never at NaN', () => {
		expect(xPosition(0, 1)).toBe(0);
	});
});

describe('heightPercent', () => {
	it('gives how far up the chart a value sits, in percent', () => {
		expect(heightPercent(0, 50)).toBe(0);
		expect(heightPercent(25, 50)).toBe(50);
		expect(heightPercent(50, 50)).toBe(100);
	});
});

describe('linePoints', () => {
	it('writes the points for a 100 × 100 SVG, y down from the top', () => {
		expect(linePoints([0, 25, 50], 50)).toBe('0,100 50,50 100,0');
	});

	it('rounds to two decimals, keeping the page short', () => {
		expect(linePoints([0, 1, 2], 3)).toBe('0,100 50,66.67 100,33.33');
	});
});
