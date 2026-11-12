import {Platform} from 'react-native';
import * as picker from 'expo-image-picker';
import * as manipulator from 'expo-image-manipulator';
import {capturePaperPhoto,printPaper} from '../features/paperRoutine/platform';
import {createPaperSheet} from '../features/paperRoutine/model';
jest.mock('expo-print',()=>({printAsync:jest.fn()}),{virtual:true});
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(),setItem:jest.fn()}));
jest.mock('expo-image-picker',()=>({requestCameraPermissionsAsync:jest.fn(),launchCameraAsync:jest.fn(),launchImageLibraryAsync:jest.fn()}));
jest.mock('expo-image-manipulator',()=>({manipulateAsync:jest.fn(),SaveFormat:{JPEG:'jpeg'}}));
jest.mock('expo-crypto',()=>({randomUUID:()=> '12345678-1234-4123-8123-123456789abc'}));
beforeEach(()=>{jest.clearAllMocks();Object.defineProperty(Platform,'OS',{value:'ios',configurable:true});});
test('denied permission does not launch camera or fall back to personal library',async()=>{
 (picker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({granted:false});expect(await capturePaperPhoto(()=>true)).toEqual({kind:'denied'});expect(picker.launchCameraAsync).not.toHaveBeenCalled();expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
});
test('cancel causes no manipulation or store access',async()=>{
 (picker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({granted:true});(picker.launchCameraAsync as jest.Mock).mockResolvedValue({canceled:true,assets:null});
 expect(await capturePaperPhoto(()=>true)).toEqual({kind:'canceled'});expect(manipulator.manipulateAsync).not.toHaveBeenCalled();
});
test('late camera completion after account generation change is discarded',async()=>{
 let current=true;(picker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({granted:true});(picker.launchCameraAsync as jest.Mock).mockImplementation(async()=>{current=false;return {canceled:false,assets:[{uri:'file:///cache/private.jpg',width:200,height:300}]};});
 expect(await capturePaperPhoto(()=>current)).toEqual({kind:'stale'});expect(manipulator.manipulateAsync).not.toHaveBeenCalled();
});
test('a new camera shot reuses existing portrait/downsize actions and JPEG output',async()=>{
 (picker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({granted:true});(picker.launchCameraAsync as jest.Mock).mockResolvedValue({canceled:false,assets:[{uri:'file:///cache/shot.jpg',width:4032,height:3024,exif:{Orientation:6}}]});(manipulator.manipulateAsync as jest.Mock).mockResolvedValue({uri:'file:///cache/small.jpg'});
 expect(await capturePaperPhoto(()=>true)).toEqual({kind:'taken',uri:'file:///cache/small.jpg'});expect(manipulator.manipulateAsync).toHaveBeenCalledWith('file:///cache/shot.jpg',[{resize:{width:2200}}],{compress:.8,format:'jpeg'});expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
});
test('web preview explicitly declines native photo persistence',async()=>{
 Object.defineProperty(Platform,'OS',{value:'web',configurable:true});expect(await capturePaperPhoto(()=>true)).toEqual({kind:'unsupported'});expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});
const sheet=()=>createPaperSheet('paper-2026-11-13-12345678-1234-4123-8123-123456789abc','2026-11-13',[],'2026-11-12T12:00:00Z');
test('iOS uses exact printAsync html API without a printer URL',async()=>{
 const print=jest.requireMock('expo-print');print.printAsync.mockResolvedValue(undefined);
 expect(await printPaper(sheet(),()=>true)).toBe('started');
 const options=print.printAsync.mock.calls[0][0];expect(Object.keys(options)).toEqual(['html']);expect(options.html).toContain(sheet().id);
});
test('iOS incomplete/cancel differs from a started job; generic failure never resolves success',async()=>{
 const print=jest.requireMock('expo-print');print.printAsync.mockRejectedValueOnce({code:'ERR_PRINT_INCOMPLETE'});expect(await printPaper(sheet(),()=>true)).toBe('canceled');
 print.printAsync.mockRejectedValueOnce({code:'ERR_PRINTING_JOB_FAILED'});await expect(printPaper(sheet(),()=>true)).rejects.toThrow('인쇄 요청');
});
test('owner changing while the native print dialog is open suppresses old success',async()=>{
 let current=true;const print=jest.requireMock('expo-print');print.printAsync.mockImplementationOnce(async()=>{current=false;});expect(await printPaper(sheet(),()=>current)).toBe('stale');
});
