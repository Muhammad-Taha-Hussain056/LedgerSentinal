import 'reflect-metadata';

import { ForbiddenException, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';

import { AuthZGuard } from '../src/guards/auth-z.guard';
import { AUTH_Z_CAPABILITIES, OPERATOR_CAPABILITIES } from '../src/interfaces/actor-context.interface';
import type { ActorContext, OperatorCapability } from '../src/interfaces/actor-context.interface';

class OpenPolicyController {
  authenticated(this: void) {}

  @SetMetadata(AUTH_Z_CAPABILITIES, ['ledger.read'])
  read(this: void) {}

  @SetMetadata(AUTH_Z_CAPABILITIES, ['ledger.read', 'ledger.reverse'])
  reverse(this: void) {}
}

@SetMetadata(AUTH_Z_CAPABILITIES, ['invoices.read'])
class ClassPolicyController {
  inherited(this: void) {}

  @SetMetadata(AUTH_Z_CAPABILITIES, ['invoices.import'])
  override(this: void) {}
}

function buildActor(capabilities: readonly OperatorCapability[] = OPERATOR_CAPABILITIES): ActorContext {
  return Object.freeze({ actorId: 'demo-operator', actorKind: 'operator',
    capabilities: Object.freeze([...capabilities]) });
}

function buildContext(actor: unknown, handler = OpenPolicyController.prototype.read,
  extras: Record<string, unknown> = {}) {
  return new ExecutionContextHost([{ headers: {}, ...extras, actor }, {}, () => {}], OpenPolicyController, handler);
}

describe('operator capability authorization boundary (unit)', () => {
  let module: TestingModule;
  let guard: AuthZGuard;

  beforeAll(async () => {
    module = await Test.createTestingModule({ providers: [AuthZGuard, Reflector] }).compile();
    guard = module.get(AuthZGuard);
  });
  afterAll(async () => { await module.close(); });

  it('allows the fixed actor with every required capability', () => {
    expect(guard.canActivate(buildContext(buildActor(['ledger.read', 'ledger.reverse']),
      OpenPolicyController.prototype.reverse))).toBe(true);
  });

  it.each([undefined, null])('denies a missing actor even without capability metadata (case %#)', (actor) => {
    expect(() => guard.canActivate(buildContext(actor, OpenPolicyController.prototype.authenticated)))
      .toThrow(UnauthorizedException);
  });

  it('allows an authenticated actor on a route with no additional capability requirement', () => {
    expect(guard.canActivate(buildContext(buildActor([]), OpenPolicyController.prototype.authenticated))).toBe(true);
  });

  it('rejects a missing capability rather than accepting any one of the required capabilities', () => {
    expect(() => guard.canActivate(buildContext(buildActor(['ledger.read']),
      OpenPolicyController.prototype.reverse))).toThrow(ForbiddenException);
  });

  it.each([
    { headers: { 'x-actor-id': 'demo-operator', 'x-capabilities': 'ledger.read' } },
    { body: { actorId: 'demo-operator', actorKind: 'operator', capabilities: ['ledger.read'] } },
    { headers: { authorization: 'Bearer not-verified-by-this-guard' } },
  ])('never derives identity from request bodies or headers (case %#)', (extras) => {
    expect(() => guard.canActivate(buildContext(undefined, OpenPolicyController.prototype.read, extras)))
      .toThrow(UnauthorizedException);
  });

  it.each([
    { ...buildActor(), actorId: 'another-operator' },
    { ...buildActor(), actorKind: 'simulator' },
    { actorId: 'demo-operator' },
  ])('rejects a context outside the fixed operator identity (case %#)', (actor) => {
    expect(() => guard.canActivate(buildContext(actor))).toThrow(UnauthorizedException);
  });

  it.each([undefined, null, 'ledger.read', ['*'], ['ledger.read', 'system.admin']])(
    'denies malformed or unknown actor capabilities (case %#)', (capabilities) => {
      expect(() => guard.canActivate(buildContext({ ...buildActor(), capabilities })))
        .toThrow(ForbiddenException);
    },
  );

  it('inherits class policy and lets explicit handler policy override it', () => {
    const actor = buildActor(['invoices.read']);
    const inherited = new ExecutionContextHost([{ actor }], ClassPolicyController,
      ClassPolicyController.prototype.inherited);
    const override = new ExecutionContextHost([{ actor }], ClassPolicyController,
      ClassPolicyController.prototype.override);
    expect(guard.canActivate(inherited)).toBe(true);
    expect(() => guard.canActivate(override)).toThrow(ForbiddenException);
    expect(guard.canActivate(new ExecutionContextHost([{ actor: buildActor(['invoices.import']) }],
      ClassPolicyController, ClassPolicyController.prototype.override))).toBe(true);
  });

  it.each([null, 'ledger.read', ['unknown.capability'], [undefined]])(
    'fails closed on malformed route policy (case %#)', (required) => {
      const handler = () => {};
      Reflect.defineMetadata(AUTH_Z_CAPABILITIES, required, handler);
      expect(() => guard.canActivate(buildContext(buildActor(), handler))).toThrow(ForbiddenException);
    },
  );

  it('does not mutate the actor or its capabilities', () => {
    const actor = buildActor(['ledger.read']);
    const before = JSON.stringify(actor);
    expect(guard.canActivate(buildContext(actor))).toBe(true);
    expect(JSON.stringify(actor)).toBe(before);
    expect(Object.isFrozen(actor.capabilities)).toBe(true);
  });

  it('does not reuse an authorized actor or grant across requests', () => {
    expect(guard.canActivate(buildContext(buildActor()))).toBe(true);
    expect(() => guard.canActivate(buildContext(buildActor([])))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(buildContext(undefined))).toThrow(UnauthorizedException);
  });

  it('rejects a non-HTTP execution context', () => {
    const context = buildContext(buildActor());
    context.setType('rpc');
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});
