import {describe,expect,it} from 'vitest';
import {terminalAccessAllowed,terminalSuggestions,type TerminalSuggestionSource} from '../../../src/survival/terminalSuggestions';
const normal={testing:false,saveLocked:false},test={testing:true,saveLocked:true};
const commands:TerminalSuggestionSource[]=[
  {name:'join',help:'world',suggest:(_args,index)=>index===0?['island','test']:[]},
  {name:'join.island',help:'island'},{name:'join.test',help:'test'},
  {name:'give',help:'item count',access:'testing',suggest:(_args,index)=>index===0?['wood','stone','warmJacket']:index===1?['1','100']:[]},
];
describe('terminal permissions and suggestions',()=>{
  it('requires both Testing Mode and sticky save protection',()=>{
    expect(terminalAccessAllowed('testing',normal)).toBe(false);
    expect(terminalAccessAllowed('testing',{testing:true,saveLocked:false})).toBe(false);
    expect(terminalAccessAllowed('testing',{testing:false,saveLocked:true})).toBe(false);
    expect(terminalAccessAllowed('testing',test)).toBe(true);
    expect(terminalAccessAllowed('normal',test)).toBe(false);
  });
  it('shows no buttons for an empty input and filters from the first letter',()=>{
    expect(terminalSuggestions('',commands,test)).toEqual([]);
    expect(terminalSuggestions('j',commands,normal).map(x=>x.label)).toEqual(['join','join.island','join.test']);
  });
  it('offers real parameter completions and respects permissions',()=>{
    expect(terminalSuggestions('give wo',commands,normal)).toEqual([]);
    expect(terminalSuggestions('give wo',commands,test).map(x=>x.value)).toEqual(['give wood ']);
    expect(terminalSuggestions('give wood ',commands,test).map(x=>x.value)).toEqual(['give wood 1 ','give wood 100 ']);
    expect(terminalSuggestions('join i',commands,normal).map(x=>x.value)).toEqual(['join island ']);
  });
});