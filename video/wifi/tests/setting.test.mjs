import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateSetting} from '../home-contract.mjs';

const sample = {
  roomBottom: -145, plinthTop: -145, plinthBottom: -365, ground: -365,
  serverBottom: -70, servicePadTop: -70, servicePadBottom: -365,
  nearBank: 2180, farBank: 3620, water: -610,
  farGround:-365, houseBack:1585, serviceFront:5465,
  features: ['terrace','planting','bridge','canal','neighbourhood','windowView','quay','serverRoom'],
};
test('the cutaway and server pad rest on their foundations on opposite banks', () => {
  assert.doesNotThrow(() => validateSetting(sample));
  for (const change of [{plinthTop:-245},{servicePadTop:80},{servicePadBottom:-200},
    {serviceFront:3300},{houseBack:2800},{farGround:-399},{farBank:2000},
    {water:-300},{ground:null},{features:['terrace']},{roomBottom:undefined}]) {
    assert.throws(() => validateSetting({...sample,...change}));
  }
});
