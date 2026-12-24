// Writes the game's own mob models as JSON for year/mobs.js. Compile and run against the client jar and its libraries:
//   java -cp <client jar;libraries;.> Models models.json minecraft:warden#main,minecraft:ghast#main,...
import java.lang.reflect.*;import java.util.*;import java.nio.file.*;
import net.minecraft.client.model.geom.*;import net.minecraft.client.model.geom.builders.*;
public class Models{
 static String f(float v){String s=String.format(Locale.ROOT,"%.4f",v).replaceAll("0+$","").replaceAll("\\.$","");return s.equals("-0")?"0":s;}
 static Object get(Object o,String n)throws Exception{Field x=o.getClass().getDeclaredField(n);x.setAccessible(true);return x.get(o);}
 static Object call(Object o,String n)throws Exception{Method m=o.getClass().getDeclaredMethod(n);m.setAccessible(true);return m.invoke(o);}
 static String part(ModelPart p)throws Exception{
  StringBuilder b=new StringBuilder("{\"p\":["+f(p.x)+","+f(p.y)+","+f(p.z)+"],\"r\":["+f(p.xRot)+","+f(p.yRot)+","+f(p.zRot)+"]");
  if(p.xScale!=1)b.append(",\"s\":"+f(p.xScale)); if(!p.visible)b.append(",\"h\":1");
  List<?> cubes=(List<?>)get(p,"cubes");
  if(!cubes.isEmpty()){b.append(",\"q\":[");boolean first=true;for(Object c:cubes)for(Object poly:(Object[])get(c,"polygons")){if(!first)b.append(",");first=false;b.append("[");Object[] vs=(Object[])call(poly,"vertices");for(int i=0;i<vs.length;i++){Object v=vs[i];if(i>0)b.append(",");b.append(f((Float)call(v,"x"))+","+f((Float)call(v,"y"))+","+f((Float)call(v,"z"))+","+f((Float)call(v,"u"))+","+f((Float)call(v,"v")));}b.append("]");}b.append("]");}
  Map<?,?> ch=(Map<?,?>)get(p,"children");if(!ch.isEmpty()){b.append(",\"c\":{");boolean first=true;for(var e:ch.entrySet()){if(!first)b.append(",");first=false;b.append("\""+e.getKey()+"\":"+part((ModelPart)e.getValue()));}b.append("}");}
  return b.append("}").toString();}
 public static void main(String[] a)throws Exception{
  net.minecraft.SharedConstants.tryDetectVersion();net.minecraft.server.Bootstrap.bootStrap();
  Map<ModelLayerLocation,LayerDefinition> m=LayerDefinitions.createRoots();
  if(a.length==1){for(var k:m.keySet())System.out.println("L "+k);return;}
  StringBuilder o=new StringBuilder("{");boolean first=true;Set<String> want=new HashSet<>(Arrays.asList(a[1].split(",")));
  for(var e:m.entrySet()){String k=e.getKey().toString();if(!want.contains(k))continue;if(!first)o.append(",");first=false;o.append("\""+k.replace("minecraft:","").replace("#main","")+"\":"+part(e.getValue().bakeRoot()));}
  Files.writeString(Path.of(a[0]),o.append("}").toString());System.out.println(o.length());}
}
