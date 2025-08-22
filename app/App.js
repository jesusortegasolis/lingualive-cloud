import React, { useEffect, useRef, useState } from 'react';
import { SafeAreaView, View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ScrollView, Image } from 'react-native';
import { GiftedChat } from 'react-native-gifted-chat';
import * as Speech from 'expo-speech';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';
import { RTCPeerConnection, mediaDevices } from 'react-native-webrtc';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from './services/api';

export default function App(){
  const [token, setToken] = useState(null);
  useEffect(()=>{ (async()=>{ setToken(await AsyncStorage.getItem('token')) })(); }, []);
  return (
    <SafeAreaView style={{flex:1}}>
      <View style={styles.header}><Text style={styles.title}>LinguaLive</Text></View>
      {!token ? <Auth onAuth={(t)=>setToken(t)} /> : <Main />}
    </SafeAreaView>
  );
}

function Auth({ onAuth }){
  const [email,setEmail]=useState('demo@example.com'), [password,setPassword]=useState('demo1234');
  return (
    <View style={{ padding:16 }}>
      <Text style={styles.section}>Acceso</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Correo" />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Contraseña" secureTextEntry />
      <TouchableOpacity onPress={async()=>{ try{ const j=await api.login({email,password}); onAuth(j.token) }catch{ try{ const j=await api.register({email,password,display_name:email.split('@')[0]}); onAuth(j.token) }catch{ Alert.alert('Error','No se pudo acceder'); } } }} style={styles.btnPrimary}><Text style={styles.btnPrimaryTxt}>Entrar</Text></TouchableOpacity>
    </View>
  );
}

function Main(){
  const [tab,setTab]=useState('chat');
  return (
    <View style={{flex:1}}>
      <View style={styles.tabs}>
        <Tab label="Chat" active={tab==='chat'} onPress={()=>setTab('chat')} />
        <Tab label="Cámara" active={tab==='camera'} onPress={()=>setTab('camera')} />
        <Tab label="Llamada" active={tab==='call'} onPress={()=>setTab('call')} />
        <Tab label="Glosario" active={tab==='gloss'} onPress={()=>setTab('gloss')} />
      </View>
      {tab==='chat' && <Chat />}
      {tab==='camera' && <Camera />}
      {tab==='call' && <Call />}
      {tab==='gloss' && <Glossary />}
    </View>
  );
}

function Tab({ label, active, onPress }){
  return <TouchableOpacity onPress={onPress} style={[styles.tab, active && styles.tabActive]}><Text style={{color:active?'#fff':'#333', fontWeight:'700'}}>{label}</Text></TouchableOpacity>;
}

function Chat(){
  const [messages,setMessages]=useState([]);
  const [source,setSource]=useState('auto'), [target,setTarget]=useState('en');
  const [org,setOrg]=useState('default'); const [gloss,setGloss]=useState([]);
  useEffect(()=>{ (async()=>{ try{ const g=await api.glossary(org); setGloss(g); }catch{} })(); },[org]);

  const onSend=async(newMessages=[])=>{
    setMessages(prev=>GiftedChat.append(prev,newMessages));
    const m=newMessages[0];
    const j=await api.translate({ text:m.text, source, target, glossary:gloss });
    Speech.speak(j.translated, { language: target });
    setMessages(prev=>GiftedChat.append(prev,[{ _id:Math.random().toString(36).slice(2), text:j.translated, createdAt:new Date(), user:{ _id:2, name:'LinguaLive' } }]));
  };
  return (
    <View style={{flex:1}}>
      <View style={{ flexDirection:'row', padding:8 }}>
        <TextInput style={[styles.input,{flex:1, marginRight:6}]} value={source} onChangeText={setSource} placeholder="de (auto)" />
        <TextInput style={[styles.input,{flex:1}]} value={target} onChangeText={setTarget} placeholder="a (en)" />
      </View>
      <GiftedChat messages={messages} onSend={onSend} user={{ _id:1 }} placeholder="Escribe..." />
    </View>
  );
}

function Camera(){
  const [img,setImg]=useState(null), [text,setText]=useState(''), [result,setResult]=useState('');
  const snap=async()=>{
    const perm=await ImagePicker.requestCameraPermissionsAsync(); if(!perm.granted) return Alert.alert('Permiso denegado');
    const r=await ImagePicker.launchCameraAsync({ base64:true }); if(!r.canceled){ const a=r.assets[0]; setImg(a.uri); const base64=`data:${a.type||'image/jpg'};base64,${a.base64}`; const j=await api.ocr({ imageBase64:base64, target:'en' }); setText(j.text); setResult(j.translated); }
  };
  return (
    <ScrollView contentContainerStyle={{ padding:16 }}>
      <TouchableOpacity onPress={snap} style={styles.btnPrimary}><Text style={styles.btnPrimaryTxt}>Tomar foto</Text></TouchableOpacity>
      {img && <Image source={{ uri: img }} style={{ width:'100%', height:240, marginTop:12, borderRadius:8 }} />}
      {!!text && <View style={styles.card}><Text style={styles.section}>Texto</Text><Text>{text}</Text></View>}
      {!!result && <View style={styles.card}><Text style={styles.section}>Traducción</Text><Text>{result}</Text></View>}
    </ScrollView>
  );
}

function Call(){
  const [room,setRoom]=useState('room1');
  const [live,setLive]=useState(false);
  const [transcript,setTranscript]=useState('');
  const [translated,setTranslated]=useState('');
  const [target,setTarget]=useState('es');
  const sig=useRef(null), pc=useRef(null), rec=useRef(null), rtw=useRef(null), loop=useRef(false);

  useEffect(()=>{ const ws=api.socket(); sig.current=ws; ws.addEventListener('open',()=>ws.send(JSON.stringify({ type:'join', room }))); ws.addEventListener('message',async(ev)=>{ const msg=JSON.parse(ev.data); if(msg.type==='signal'&&pc.current){ const d=msg.data; if(d.sdp) await pc.current.setRemoteDescription(d); if(d.candidate) await pc.current.addIceCandidate(d); if(d.sdp&&d.type==='offer'){ const ans=await pc.current.createAnswer(); await pc.current.setLocalDescription(ans); ws.send(JSON.stringify({ type:'signal', data: pc.current.localDescription })); } } }); return ()=>ws&&ws.close(); },[room]);

  const startCall=async()=>{
    const stream=await mediaDevices.getUserMedia({ audio:true, video:false });
    const cfg={ iceServers:[{ urls:(process.env.EXPO_PUBLIC_STUN_URLS||'stun:stun.l.google.com:19302').split(',') }, { urls:(process.env.EXPO_PUBLIC_TURN_URLS||'').split(','), username:process.env.EXPO_PUBLIC_TURN_USERNAME, credential:process.env.EXPO_PUBLIC_TURN_CREDENTIAL }] };
    pc.current=new RTCPeerConnection(cfg);
    stream.getTracks().forEach(t=>pc.current.addTrack(t,stream));
    pc.current.onicecandidate=(e)=>e.candidate && sig.current?.send(JSON.stringify({ type:'signal', data:e.candidate }));
    const offer=await pc.current.createOffer(); await pc.current.setLocalDescription(offer);
    sig.current?.send(JSON.stringify({ type:'signal', data: pc.current.localDescription }));
  };

  const startLive=async()=>{
    if(live) return;
    const { status } = await Audio.requestPermissionsAsync(); if(status!=='granted') return Alert.alert('Permiso de audio requerido');
    await Audio.setAudioModeAsync({ allowsRecordingIOS:true, playsInSilentModeIOS:true });
    const ws=api.realtime('deepgram'); rtw.current=ws;
    ws.onmessage=async(e)=>{ try{ const msg=JSON.parse(e.data); const t=msg?.channel?.alternatives?.[0]?.transcript || msg?.transcript || ''; if(t){ setTranscript(t); const tr=await api.translate({ text:t, source:'auto', target }); setTranslated(tr.translated); } }catch{} };
    ws.onopen=async()=>{
      loop.current=true;
      while(loop.current){
        const recObj=new Audio.Recording(); rec.current=recObj;
        await recObj.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        await recObj.startAsync(); await new Promise(r=>setTimeout(r,400)); await recObj.stopAndUnloadAsync();
        const uri=recObj.getURI(); if(uri && ws.readyState===1){ const b64=await FileSystem.readAsStringAsync(uri,{ encoding: FileSystem.EncodingType.Base64 }); ws.send(JSON.stringify({ type:'audio', audio:b64, encoding:'linear16', sampleRate:16000 })); }
      }
    };
    setLive(true);
  };
  const stopLive=async()=>{ loop.current=false; try{ await rec.current?.stopAndUnloadAsync() }catch{}; if(rtw.current) rtw.current.close(); setLive(false); };

  return (
    <ScrollView contentContainerStyle={{ padding:16 }}>
      <Text style={styles.section}>Sala</Text>
      <TextInput style={styles.input} value={room} onChangeText={setRoom} />
      <TouchableOpacity onPress={startCall} style={styles.btnPrimary}><Text style={styles.btnPrimaryTxt}>Iniciar llamada</Text></TouchableOpacity>
      <Text style={[styles.section,{marginTop:8}]}>Subtítulos en vivo</Text>
      {!live ? <TouchableOpacity onPress={startLive} style={styles.btnPrimary}><Text style={styles.btnPrimaryTxt}>Empezar</Text></TouchableOpacity> :
        <TouchableOpacity onPress={stopLive} style={[styles.btnPrimary,{backgroundColor:'#7f1d1d'}]}><Text style={styles.btnPrimaryTxt}>Detener</Text></TouchableOpacity>}
      {!!transcript && <View style={styles.card}><Text style={styles.section}>Transcripción</Text><Text>{transcript}</Text></View>}
      {!!translated && <View style={styles.card}><Text style={styles.section}>Traducción</Text><Text>{translated}</Text></View>}
    </ScrollView>
  );
}

function Glossary(){
  const [org,setOrg]=useState('default');
  const [src,setSrc]=useState('en'), [tgt,setTgt]=useState('es');
  const [term,setTerm]=useState(''), [value,setValue]=useState('');
  const [items,setItems]=useState([]);
  const load=async()=>{ try{ setItems(await api.glossary(org)); }catch{} };
  useEffect(()=>{ load(); },[org]);
  const add=async()=>{ try{ await api.addGlossary(org,{ source_lang:src, target_lang:tgt, source_term:term, target_term:value }); setTerm(''); setValue(''); load(); }catch{ Alert.alert('Error','No se pudo añadir'); } };
  return (
    <ScrollView contentContainerStyle={{ padding:16 }}>
      <Text style={styles.section}>Glosario</Text>
      <TextInput style={styles.input} value={org} onChangeText={setOrg} placeholder="Org ID" />
      <View style={{ flexDirection:'row' }}>
        <TextInput style={[styles.input,{flex:1,marginRight:6}]} value={src} onChangeText={setSrc} placeholder="src (en)" />
        <TextInput style={[styles.input,{flex:1}]} value={tgt} onChangeText={setTgt} placeholder="tgt (es)" />
      </View>
      <TextInput style={styles.input} value={term} onChangeText={setTerm} placeholder="Término fuente" />
      <TextInput style={styles.input} value={value} onChangeText={setValue} placeholder="Término destino" />
      <TouchableOpacity onPress={add} style={styles.btnPrimary}><Text style={styles.btnPrimaryTxt}>Agregar</Text></TouchableOpacity>
      {items.map((it,idx)=>(<View key={idx} style={styles.card}><Text>{it.source_lang}->{it.target_lang}</Text><Text>{it.source_term} → <Text style={{fontWeight:'700'}}>{it.target_term}</Text></Text></View>))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header:{ padding:16, backgroundColor:'#eef3ff' }, title:{ fontSize:20, fontWeight:'900', color:'#1e2a78' },
  tabs:{ flexDirection:'row', paddingHorizontal:8, paddingTop:8, flexWrap:'wrap' }, tab:{ marginRight:8, marginBottom:8, paddingHorizontal:10, paddingVertical:6, backgroundColor:'#e2e8f0', borderRadius:8 }, tabActive:{ backgroundColor:'#1e2a78' },
  input:{ borderWidth:1, borderColor:'#cbd5e1', borderRadius:8, padding:8, marginVertical:8 },
  section:{ fontWeight:'800', marginBottom:6 },
  btnPrimary:{ backgroundColor:'#1e2a78', padding:12, borderRadius:10, marginTop:6, alignItems:'center' }, btnPrimaryTxt:{ color:'#fff', fontWeight:'800' },
  card:{ borderWidth:1, borderColor:'#e5e7eb', borderRadius:10, padding:10, marginTop:10 }
});
