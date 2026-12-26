'use strict';
const P=require('./_portal.cjs');
const {handle}=require('./_gatt-google.cjs');
exports.handler=event=>handle(event,{P,store:require('./_gatt-google-store.cjs')});
