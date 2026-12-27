const env = require('../config/env');
const Match = require('../models/Match');
const { recordDelivery } = require('../services/ball.service');
const { generateDelivery } = require('./deliveryGenerator');

const MAX_OVERS_PER_INNINGS = 20;
const MAX_WICKETS_PER_INNINGS = 10;

class DemoSimulator {
  constructor() {
    this.timerId = null;
    this.running = false;
    this.inFlight = false;
    this.consecutiveIllegal = 0;
  }

  async ensureDemoMatch() {
    let match = await Match.findOne({ matchKey: 'demo' });
    if (!match) {
      match = await Match.create({
        matchKey: 'demo',
        title: 'India vs Australia — Live Demo T20',
        teamA: { name: 'India', shortName: 'IND' },
        teamB: { name: 'Australia', shortName: 'AUS' },
        status: 'live',
        currentInnings: 1,
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        currentScore: {
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          overs: '0.0',
          runRate: 0,
        },
        nextSeq: 0,
        activeInningsStartSeq: 0,
      });
    } else if (
      match.currentInnings === 1 &&
      (match.matchCycleStartSeq || 0) < (match.activeInningsStartSeq || 0)
    ) {
      match.matchCycleStartSeq = match.activeInningsStartSeq;
      await match.save();
    }
    return match;
  }

  async transitionIfNeeded(match) {
    const legalBalls = match.currentScore?.legalBalls ?? 0;
    const wickets = match.currentScore?.wickets ?? 0;
    const runs = match.currentScore?.runs ?? 0;
    const targetReached =
      (match.currentInnings || 1) === 2 &&
      typeof match.target === 'number' &&
      runs >= match.target;
    const inningsOver =
      legalBalls >= MAX_OVERS_PER_INNINGS * 6 ||
      wickets >= MAX_WICKETS_PER_INNINGS ||
      targetReached;

    if (!inningsOver) return match;

    if ((match.currentInnings || 1) === 1) {
      match.target = runs + 1;
      match.currentInnings = 2;
      match.battingTeam = match.teamB?.name || 'Team B';
      match.bowlingTeam = match.teamA?.name || 'Team A';
    } else {
      // Loop demo match indefinitely while keeping strictly increasing seq
      match.target = null;
      match.currentInnings = 1;
      match.battingTeam = match.teamA?.name || 'Team A';
      match.bowlingTeam = match.teamB?.name || 'Team B';
      match.matchCycleStartSeq = match.nextSeq;
    }

    match.activeInningsStartSeq = match.nextSeq;
    match.currentScore = {
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
    };
    await match.save();

    const eventPublisher = require('../websocket/eventPublisher');
    eventPublisher.publish(match.matchKey, {
      type: 'match_reset',
      matchId: match.matchKey,
      seq: match.nextSeq,
      currentInnings: match.currentInnings,
      battingTeam: match.battingTeam,
      bowlingTeam: match.bowlingTeam,
      target: match.target,
      score: match.currentScore,
      isNewMatchCycle: match.currentInnings === 1,
    });

    return match;
  }

  async step(matchKey = 'demo') {
    if (this.inFlight) return null;
    this.inFlight = true;
    try {
      let match = await Match.findOne({ matchKey });
      if (!match && matchKey === 'demo') {
        match = await this.ensureDemoMatch();
      }
      if (!match) return null;

      const now = Date.now();
      const minGapMs = Math.max(0, env.simulatorIntervalMs - 250);
      if (
        this.running &&
        match.updatedAt &&
        now - new Date(match.updatedAt).getTime() < minGapMs
      ) {
        return null;
      }

      match = await this.transitionIfNeeded(match);

      const forceLegal = this.consecutiveIllegal >= 1;
      const delivery = generateDelivery({ forceLegal });
      const result = await recordDelivery(matchKey, {
        ...delivery,
        innings: match.currentInnings,
      });

      if (result.ball.isLegalDelivery) {
        this.consecutiveIllegal = 0;
      } else {
        this.consecutiveIllegal += 1;
      }

      return result;
    } catch (err) {
      console.error('[SimulatorStepError]', err?.message || err);
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  scheduleNext(delayMs = env.simulatorIntervalMs) {
    if (!this.running) return;
    if (this.timerId) {
      clearTimeout(this.timerId);
    }
    this.timerId = setTimeout(async () => {
      if (!this.running) return;
      const result = await this.step('demo');
      if (!this.running) return;

      const completedOver =
        result?.ball?.isLegalDelivery &&
        (result?.score?.legalBalls ?? 0) > 0 &&
        result.score.legalBalls % 6 === 0;

      const nextDelay =
        completedOver
          ? env.simulatorOverPauseMs
          : env.simulatorIntervalMs;
      this.scheduleNext(nextDelay);
    }, delayMs);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.scheduleNext(env.simulatorIntervalMs);
  }

  pause() {
    this.running = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  resume() {
    this.start();
  }

  getStatus() {
    return {
      running: this.running,
      intervalMs: env.simulatorIntervalMs,
      overPauseMs: env.simulatorOverPauseMs,
    };
  }
}

module.exports = new DemoSimulator();
