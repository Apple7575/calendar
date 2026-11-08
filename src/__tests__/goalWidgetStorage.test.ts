// BL-65: the writer stores one App Group key and reloads only the goal widget, and only when the value changes.
const mockSet=jest.fn(),mockReload=jest.fn();
jest.mock('@bacons/apple-targets',()=>{
 class ExtensionStorage{static reloadWidget=(k:string)=>mockReload(k);suite:string;constructor(suite:string){this.suite=suite}set(k:string,v:string){mockSet(this.suite,k,v)}}
 return {ExtensionStorage};
});
import {writeGoalWidget} from '../lib/goalWidgetStorage';
import type {GoalWidgetPayload} from '../lib/goalWidget';

const payload=(title:string):GoalWidgetPayload=>({v:1,day:'2026-11-07',weekStart:'2026-11-02',goal:{title,why:null,dueDate:null,week:null,others:0}});

test('writes the key, reloads only GoalWidget, and skips an unchanged value',()=>{
 writeGoalWidget(payload('가'));
 expect(mockSet).toHaveBeenCalledTimes(1);
 expect(mockSet).toHaveBeenCalledWith('group.com.newblueday.mycalendar','goalWidget',JSON.stringify(payload('가')));
 expect(mockReload.mock.calls).toEqual([['GoalWidget']]);
 writeGoalWidget(payload('가'));
 expect(mockSet).toHaveBeenCalledTimes(1);
 writeGoalWidget(payload('나'));
 expect(mockSet).toHaveBeenCalledTimes(2);
 expect(mockReload).toHaveBeenCalledTimes(2);
});

test('a failed write is quiet and tried again next time',()=>{
 mockSet.mockImplementationOnce(()=>{throw new Error('no group')});
 expect(()=>writeGoalWidget(payload('다'))).not.toThrow();
 const calls=mockSet.mock.calls.length;
 writeGoalWidget(payload('다'));
 expect(mockSet.mock.calls.length).toBe(calls+1);
});
