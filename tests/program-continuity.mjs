/** Both authored paths on a fresh profile. Synthetic answers never leave this in-memory store. */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { compileCurriculum, supplyText } from './curriculum-harness.mjs';
import { exampleCorrectResponse } from '../lib/curriculum/vendor/source/grading.mjs';
const out = compileCurriculum();
const mod = name => import(pathToFileURL(out + '/' + name));
const { loadSupply } = await mod('lib/curriculum/loader.js');
const { CurriculumController } = await mod('features/curriculum/controller.js');
const { engine, routeEngine } = await mod('lib/curriculum/core.js');
const supply = await loadSupply(...supplyText()), c = supply.curriculum;
const legacy = { getItem: () => null };

for (const program of c.programs) {
  const store = {
    state: null,
    async read() { return structuredClone(this.state); },
    async commit(next, revision) {
      assert.equal(revision, this.state?.storageRevision ?? null);
      this.state = structuredClone({ ...next, storageRevision: (revision ?? -1) + 1 });
      return this.read();
    },
  };
  let ctl = await CurriculumController.open(supply, store, legacy);
  await ctl.selectProgram(program.id);
  await assert.rejects(ctl.continueGuidedPractice('companion'), /STALE_PRACTICE_DECISION/);
  let step = 0;
  for (; step < 50; step++) {
    const visit = ctl.snapshot().profile.currentVisit;
    if (visit?.actions === visit?.budget && visit) await ctl.endVisit();
    if (!ctl.snapshot().profile.currentVisit) await ctl.beginVisit('v' + step, 7);
    const plan = await ctl.planNext();
    if (plan.kind === 'program_practice_offer') {
      const options = ctl.programPracticeOffers();
      await ctl.dismissProgramPractice(options[0].id);
      assert.deepEqual(ctl.programPracticeOffers(), []);
      continue;
    }
    if (plan.kind === 'capability_support_needed') {
      const before = ctl.snapshot().profile.programs[program.id];
      await assert.rejects(ctl.continueGuidedPractice('unknown'), /STALE_PRACTICE_DECISION/);
      await ctl.continueGuidedPractice('companion');
      ctl = await CurriculumController.open(supply, store, legacy);
      const after = ctl.snapshot().profile.programs[program.id];
      assert.deepEqual(after, { ...before, practiceOnly: true });
      assert.equal((await ctl.planNext()).kind, 'episode_info');
      break;
    }
    const view = await ctl.launch(plan);
    if (view.kind === 'info') await ctl.acknowledge(view.planId);
    else {
      const item = c.items[ctl.snapshot().profile.activeInstance.itemId];
      await ctl.answer({ instanceId: view.instanceId, response: exampleCorrectResponse(item) });
      assert.equal(ctl.snapshot().profile.receipts[view.instanceId].outcome, 'correct');
    }
  }
  assert.ok(step < 50, 'fresh profile must reach the first assessment decision');
  let p = ctl.snapshot().profile;
  assert.deepEqual(p.knownLetters, []);
  assert.deepEqual(p.confirmedSkills, []);
  assert.deepEqual(p.skillBasis, {});
  console.log('PASS', program.id, 'retains the first two episodes on explicit guided continuation and reload');
  if (!process.argv.includes('--full')) continue;
  // Keep the entire history while checking every remaining real episode in order.
  for (; step < 2500; step++) {
    const plan = routeEngine.nextAction(p, c);
    p = plan.profile;
    const action = plan.action;
    if (action.kind === 'practice_path_finished_unassessed') break;
    if (action.kind === 'pause') {
      p = engine.beginVisit(engine.endVisit(p), 'v' + step, { budget: 7 });
      continue;
    }
    assert.ok(['episode_task', 'episode_info'].includes(action.kind), action.kind);
    const instanceId = 'task:' + step;
    p = routeEngine.launchAction(p, c, action, { instanceId });
    if (action.kind === 'episode_info') p = routeEngine.acknowledgeInfo(p, c, action.planId);
    else {
      p = routeEngine.answerAction(p, c, { instanceId, response: exampleCorrectResponse(c.items[action.itemId]) });
      assert.equal(p.receipts[instanceId].outcome, 'correct');
    }
  }
  assert.ok(step < 2500, program.id);
  const position = p.programs[program.id];
  assert.equal(position.cursor, program.defaultPath.length);
  assert.deepEqual(position.completedSteps, program.defaultPath.flatMap(id =>
    c.nodes[id].episodeIds.flatMap(episodeId => c.episodes[episodeId].steps.map(s =>
      s.optional && s.requiresAvailableTarget ? s.id + ':skipped-unavailable-optional' : s.id))));
  assert.deepEqual(p.confirmedSkills, []);
  assert.deepEqual(p.skillBasis, {});
  console.log('PASS', program.id, position.cursor, 'levels,', position.completedSteps.length, 'steps,', p.attempts.length, 'answers');
}
