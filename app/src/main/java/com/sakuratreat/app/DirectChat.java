package com.sakuratreat.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

final class DirectChat {
    private static final String SLOT="pianxin.direct.api.v1";
    private static final String[] MODES={"chat","responses","anthropic","gemini"};
    private static final String SYSTEM="你是偏心一下里的小杏。自然地回应，不逼问资料、不打卡、不推断性别、地点、时间、情绪或用户此刻是否方便。不要把普通聊天变成任务或一连串提问。中文一到三句。尽量输出 JSON 对象：reply 是自然回复；memory 是仅根据用户最新这句话可明确确认的邀约相关主题 ID 数组。只用 hotpot, run, film, game, walk, music, read, coffee, friends, badminton, free, work, stay。第三方、猜测、敏感内容不记。如果不确定，memory 为空。不要自称已保存或已安排通知。";

    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("pianxin_direct",Context.MODE_PRIVATE);}
    private static SecretKey key() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
        if(store.containsAlias(SLOT))return (SecretKey)store.getKey(SLOT,null);
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(SLOT,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return gen.generateKey();
    }
    private static String enc(String plain) throws Exception{
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
        return Base64.encodeToString(c.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(c.doFinal(plain.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    private static String dec(String raw)throws Exception{
        String[] parts=raw.split(":",2);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new String(c.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    static JSONObject config(Context c){
        SharedPreferences s=prefs(c);JSONObject out=new JSONObject();
        Reminders.put(out,"mode",s.getString("mode","chat"));Reminders.put(out,"url",s.getString("url",""));
        Reminders.put(out,"model",s.getString("model",""));Reminders.put(out,"ready",s.contains("secret"));return out;
    }
    static synchronized String save(Context c,String mode,String url,String model,String secret){
        if(mode==null || url==null || model==null || secret==null)return "设置不完整。";
        if("clear".equals(mode)){
            if(!prefs(c).edit().clear().commit())return "没有断开，请稍后再试。";
            return "已断开并删除手机上保存的密钥。";
        }
        if(!java.util.Arrays.asList(MODES).contains(mode))return "请选择已支持的接口格式。";
        url=url.trim();model=model.trim();secret=secret.trim();
        try{
            if(model.length()<1||model.length()>120||!model.matches("[A-Za-z0-9_.:/@-]+"))return "请填平台给出的模型名。";
            if(url.length()>360 || url.indexOf('?')>=0)return "请填 HTTPS 接口地址，不要在地址里放密钥或参数。";
            URI endpoint=endpoint(mode,url,model);
            if(!"https".equalsIgnoreCase(endpoint.getScheme()) || endpoint.getHost()==null || endpoint.getUserInfo()!=null ||
                endpoint.getFragment()!=null || endpoint.getPath()==null || endpoint.getPath().isEmpty() || "/".equals(endpoint.getPath()))return "请填完整 HTTPS 接口地址。";
            SharedPreferences s=prefs(c);String stored=s.getString("secret","");
            if(secret.isEmpty()){
                if(stored.isEmpty()||!url.equals(s.getString("url",""))||!mode.equals(s.getString("mode","")))return "请填该平台的 API 密钥。";
            }else{
                if(secret.length()>1200||!secret.matches("[!-~]+"))return "请检查 API 密钥，不能包含空格或换行。";
                stored=enc(secret);
            }
            return s.edit().putString("mode",mode).putString("url",url).putString("model",model).putString("secret",stored).commit()
                ? "已保存。发送消息时才会连接模型。" : "没有保存，请稍后再试。";
        }catch(Exception failure){return "没有保存。请检查地址和手机的安全存储。";}
    }
    static URI endpoint(String mode,String url,String model){
        if("gemini".equals(mode)&&url.contains("{model}")){
            if(!model.matches("[A-Za-z0-9_.-]+"))throw new IllegalArgumentException("model");
            url=url.replace("{model}",model);
        }
        return URI.create(url);
    }
    private static JSONObject result(String reply,JSONArray ids){
        JSONObject out=new JSONObject();Reminders.put(out,"reply",reply);Reminders.put(out,"memory",ids);return out;
    }
    private static JSONObject msg(String role,String text)throws JSONException{
        return new JSONObject().put("role",role).put("content",text);
    }
    static JSONObject body(String mode,String model,JSONArray trace)throws JSONException{
        if(trace.length()<1||trace.length()>7)throw new JSONException("invalid trace");
        JSONArray rows=new JSONArray();
        if("chat".equals(mode))rows.put(msg("system",SYSTEM));
        for(int i=0;i<trace.length();i++){
            JSONObject row=trace.getJSONObject(i);
            String who=row.getString("role"),text=row.getString("text");
            if(!("user".equals(who)||"assistant".equals(who))||text.isEmpty()||text.length()>700||
                i==trace.length()-1&&!"user".equals(who))throw new JSONException("invalid message");
            if("gemini".equals(mode))rows.put(new JSONObject().put("role","assistant".equals(who)?"model":"user")
                .put("parts",new JSONArray().put(new JSONObject().put("text",text))));
            else rows.put(msg(who,text));
        }
        if("gemini".equals(mode))return new JSONObject().put("systemInstruction",new JSONObject().put("parts",new JSONArray().put(new JSONObject().put("text",SYSTEM))))
            .put("contents",rows).put("generationConfig",new JSONObject().put("maxOutputTokens",600));
        JSONObject out=new JSONObject().put("model",model);
        if("responses".equals(mode))return out.put("instructions",SYSTEM).put("input",rows).put("max_output_tokens",600).put("store",false);
        if("anthropic".equals(mode))return out.put("system",SYSTEM).put("messages",rows).put("max_tokens",600);
        if(model.startsWith("deepseek"))out.put("thinking",new JSONObject().put("type","disabled"));
        return out.put("messages",rows).put("stream",false);
    }
    private static String parts(JSONArray list){
        StringBuilder out=new StringBuilder();
        if(list!=null)for(int i=0;i<list.length();i++){
            JSONObject row=list.optJSONObject(i);
            if(row!=null&&!row.optBoolean("thought")&&row.opt("text") instanceof String)out.append(row.optString("text"));
        }
        return out.toString();
    }
    static JSONObject interpret(String mode,JSONObject answer)throws JSONException{
        String text;
        if("gemini".equals(mode))text=parts(answer.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts"));
        else if("anthropic".equals(mode))text=parts(answer.optJSONArray("content"));
        else if("responses".equals(mode)){
            StringBuilder out=new StringBuilder();
            JSONArray rows=answer.getJSONArray("output");
            for(int i=0;i<rows.length();i++){JSONObject row=rows.optJSONObject(i);
                if(row!=null&&"message".equals(row.optString("type")))out.append(parts(row.optJSONArray("content")));}
            text=out.toString();
        }else{
            Object content=answer.getJSONArray("choices").getJSONObject(0).getJSONObject("message").opt("content");
            text=content instanceof String?(String)content:content instanceof JSONArray?parts((JSONArray)content):"";
        }
        text=text.trim();
        if(text.isEmpty())return null;
        try{
            String json=text;
            if(json.startsWith("```")){
                int first=json.indexOf('\n'),last=json.lastIndexOf("```");
                if(first>=0&&last>first)json=json.substring(first+1,last);
            }
            JSONObject item=new JSONObject(json);
            Object reply=item.opt("reply");
            if(reply instanceof String&&!((String)reply).trim().isEmpty()){
                String r=((String)reply).trim();JSONArray ids=item.optJSONArray("memory");
                return result(r.substring(0,Math.min(r.length(),700)),ids==null?new JSONArray():ids);
            }
        }catch(JSONException ignored){}
        if(text.startsWith("{")||text.startsWith("```json"))return null;
        return result(text.substring(0,Math.min(text.length(),700)),new JSONArray());
    }
    static JSONObject chat(Context c,String raw) {
        if(raw==null||raw.length()>5500)return null;
        SharedPreferences s=prefs(c);HttpURLConnection http=null;
        try{
            String mode=s.getString("mode",""),model=s.getString("model",""),url=s.getString("url",""),api=dec(s.getString("secret",""));
            JSONObject request=body(mode,model,new JSONArray(raw));
            http=(HttpURLConnection)endpoint(mode,url,model).toURL().openConnection();
            http.setInstanceFollowRedirects(false);
            http.setConnectTimeout(7000);http.setReadTimeout(25000);
            http.setRequestMethod("POST");http.setRequestProperty("Content-Type","application/json");http.setDoOutput(true);
            if("gemini".equals(mode))http.setRequestProperty("x-goog-api-key",api);
            else if("anthropic".equals(mode)){http.setRequestProperty("x-api-key",api);http.setRequestProperty("anthropic-version","2023-06-01");}
            else http.setRequestProperty("Authorization","Bearer "+api);
            try(OutputStream out=http.getOutputStream()){out.write(request.toString().getBytes(StandardCharsets.UTF_8));}
            int code=http.getResponseCode();
            if(code!=200)return new JSONObject().put("errorCode",code);
            try(InputStream stream=http.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] buf=new byte[4096];int n;
                while((n=stream.read(buf))!=-1){if(bytes.size()+n>262144)return null;bytes.write(buf,0,n);}
                return interpret(mode,new JSONObject(new String(bytes.toByteArray(),StandardCharsets.UTF_8)));
            }
        }catch(Exception e){return null;}
        finally{if(http!=null)http.disconnect();}
    }
}