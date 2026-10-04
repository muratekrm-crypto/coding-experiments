import { describe, it, expect } from 'vitest';
import {
  digits, words99, groupNumber, runwayWords, headingWords, windWords, altitudeWords, frequencyWords, clockPosition, directionWords,
  bearingWords, milesWords, phonetic, callsignWords, telephonyFromName, sentence, FICTIONAL_AIRLINES,
} from './phrases.js';

describe('aviation phraseology', () => {
  it('digits use "niner"', () => {
    expect(digits('2890')).toBe('two eight niner zero');
    expect(words99(42)).toBe('forty-two');
    expect(words99(7)).toBe('seven');
  });
  it('flight numbers in group form', () => {
    expect(groupNumber('7')).toBe('seven');
    expect(groupNumber('417')).toBe('four seventeen');
    expect(groupNumber('281')).toBe('two eighty-one');
    expect(groupNumber('1265')).toBe('twelve sixty-five');
    expect(groupNumber('1205')).toBe('twelve zero five');
    expect(groupNumber('400')).toBe('four hundred');
    expect(groupNumber('2000')).toBe('two thousand');
  });
  it('runways, headings, wind', () => {
    expect(runwayWords('28R')).toBe('two eight right');
    expect(runwayWords('01L')).toBe('one left');
    expect(runwayWords('10L')).toBe('one zero left');
    expect(runwayWords('30')).toBe('three zero');
    expect(headingWords(287)).toBe('two niner zero');
    expect(headingWords(2)).toBe('three six zero');
    expect(windWords({ speedKt: 8, fromDeg: 280 })).toBe('wind two eight zero at eight');
    expect(windWords({ speedKt: 2, fromDeg: 280 })).toBe('wind calm');
    expect(windWords({ speedKt: 25, fromDeg: 304 })).toBe('wind three zero zero at twenty-five');
  });
  it('altitudes and flight levels', () => {
    expect(altitudeWords(3000)).toBe('three thousand');
    expect(altitudeWords(2500)).toBe('two thousand five hundred');
    expect(altitudeWords(10000)).toBe('one zero thousand');
    expect(altitudeWords(11000)).toBe('one one thousand');
    expect(altitudeWords(900)).toBe('niner hundred');
    expect(altitudeWords(9500)).toBe('niner thousand five hundred');
    expect(altitudeWords(23000)).toBe('flight level two three zero');
  });
  it('frequencies', () => {
    expect(frequencyWords(120.5)).toBe('one two zero point five');
    expect(frequencyWords(135.1)).toBe('one three five point one');
    expect(frequencyWords(121.75)).toBe('one two one point seven five');
  });
  it('clock positions, directions, distances', () => {
    expect(clockPosition(90, 0)).toBe(3);
    expect(clockPosition(0, 0)).toBe(12);
    expect(clockPosition(250, 280)).toBe(11);
    expect(directionWords(300)).toBe('northwest bound');
    expect(bearingWords(180)).toBe('south');
    expect(milesWords(0.7)).toBe('one mile');
    expect(milesWords(4.4)).toBe('four miles');
    expect(milesWords(12)).toBe('one two miles');
  });
  it('callsigns: fictional airlines, N-numbers by type', () => {
    expect(callsignWords('GGA417')).toBe('Golden Gate four seventeen');
    expect(callsignWords('PCR1265')).toBe('Pacific Crest twelve sixty-five');
    expect(callsignWords('PSD281')).toBe('Presidio two eighty-one');
    expect(callsignWords('XQZ12', { airline: 'Redwood Express' })).toBe('Redwood twelve');
    expect(callsignWords('XQZ12')).toBe('X-ray Quebec Zulu twelve');
    expect(callsignWords('N172SF', { type: 'ga' })).toBe('Cessna one seven two Sierra Foxtrot');
    expect(callsignWords('N91HT', { type: 'heli' })).toBe('Helicopter niner one Hotel Tango');
    expect(callsignWords('N738SF')).toBe('November seven three eight Sierra Foxtrot');
    expect(callsignWords('Talon 11')).toBe('Talon eleven');
    expect(callsignWords('')).toBe('traffic');
    expect(phonetic('SF')).toBe('Sierra Foxtrot');
    expect(telephonyFromName('Golden Gate Airways')).toBe('Golden Gate');
  });
  it('only fictional airline names', () => {
    const real = /united|delta|american|southwest|alaska|jetblue|lufthansa|british|air france|klm|emirates|qantas|virgin|frontier|spirit|hawaiian|air canada|westjet/i;
    for (const name of Object.values(FICTIONAL_AIRLINES)) expect(real.test(name)).toBe(false);
  });
  it('sentences are capitalised and punctuated for natural speech pauses', () => {
    expect(sentence('cleared to land', null, 'runway two eight right')).toBe('Cleared to land, runway two eight right.');
    expect(sentence('Roger.')).toBe('Roger.');
  });
});
