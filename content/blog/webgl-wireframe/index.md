+++
title = "在 Three.js 中用重心坐标绘制网格边框"
date = "2023-02-23T23:38:00+08:00"
description = "用重心坐标判断片元到三角形边缘的距离，通过 fwidth 和 smoothstep 改善锯齿并控制线宽。"
blogCategories = ["rendering", "work"]
blogOrder = -2
+++

### 最终效果图：
![网格边框着色最终效果](cover.png)

### 背景说明
在Threejs当中，Mesh的边框是由gl.Lines方式绘制，为了不改变图元绘制方式，本文档说明如何通过shader实现边框着色的效果。

以下为初始的样本。

![原始模型](base.png)

### 重心坐标系——靠近边缘的判定方法
在光栅化算法实现中，传入片段着色器中的顶点数据，是基于图元装配的类型，经由光栅化的线性插值计算得出。

重心坐标系作为一种权重表达，为插值计算提供简单便利的实现，以得出三角形内任一点的顶点数据，也是该方案实现的核心。

在重心坐标系中的任意点P可用以下公式表示：

![重心坐标插值公式](formula.png)

其中V0、V1、V2为顶点数据，{{< blog-math >}}\lambda_0{{< /blog-math >}}、 {{< blog-math >}}\lambda_1{{< /blog-math >}}、{{< blog-math >}}\lambda_2{{< /blog-math >}}为权重，P为三角形内任意点。

在这里我们设置三个顶点数据为V0=vec3(1,0,0)，V1=vec3(0,1,0)，V2=vec3(0,0,1)，并将其可视化会得到如下结果。

![三角形顶点权重可视化](weights.png)

在极限状态下，例如P位于V0处，此时权重系数{{< blog-math >}}\lambda_0{{< /blog-math >}}为1，{{< blog-math >}}\lambda_1{{< /blog-math >}}和{{< blog-math >}}\lambda_2{{< /blog-math >}}为0，其他顶点同理。

换一种理解方式，权重系数表达了顶点对应的三角形面积占整个三角形的面积比例。

![三角形面积划分](areas.png)

![重心坐标与面积比例](ratios.png)

因此我们得到结论：在重心坐标系中，P的任意一个系数小于阈值，代表其靠近其中一个边。

基于以上结论，我们写出边框着色shader的初版，基于计算出的alpha，得出边框着色的四方体

```glsl
varying vec3 vBarycentric;

float computeAlpha(vec3 barycentric){
  float ratio = min(min(barycentric.x,barycentric.y),barycentric.z);
  float threshold = 0.01;
  return ratio < threshold ? 1. : 0.;
}
```

![固定阈值绘制的边框](aliased.png)

### dFdx,dFdy,fwidth——抗锯齿
在上面的例子中，我们通过重心坐标系画出边缘，但是出现了锯齿，这在程序纹理实现当中是普遍存在的现象。解决的方案，是不要基于单个点计算函数的值，需要结合周边点做均值以缓解失真。

![边缘采样与抗锯齿](derivatives.png)

dFdx和dFdy函数，会基于屏幕空间的x和y方向，返回传入参数的近似偏导数。其具体实现方式会有所区别，但通常片段着色器会以2x2（称为四边形片段）进行光栅化，以支持偏导数的计算。

fwidth函数则会基于传入参数返回x和y方向的近似偏导数的绝对值之和。

以传入参数为vec3为例

```glsl
vec3 fwidth(vec3 a)
{
  return abs(dFdx(a)) + abs(dFdy(a));
}
```

换句话说，fwidth综合考虑了周围的数据，降低高频变化的影响。在我们的例子中，通过fwidth(barycentric)降低了权重系数的突变。

通过smoothstep（参考备注）函数，我们对barycentric做平滑处理，重新生成权重系数。

```glsl
varying vec3 vBarycentric;

float computeAlpha(vec3 barycentric){
  vec3 d=fwidth(barycentric);
  vec3 a3=smoothstep(vec3(0.),d,barycentric);
  return mix(1.,0.,min(min(a3.x,a3.y),a3.z));
}
```

最后，我们用d乘上线宽参数lineWidth，调节a3的变化速率，以达到减少/增加线宽的目的。

```glsl
varying vec3 vBarycentric;
const float lineWidth = 1.;

float computeAlpha(vec3 barycentric){
  vec3 d=fwidth(barycentric);
  vec3 a3=smoothstep(vec3(0.),d*lineWidth,barycentric);
  return mix(1.,0.,min(min(a3.x,a3.y),a3.z));
}
```

### 不足
#### 无法共享顶点数据
虽然该方案可以实现边框着色，但需要预先设置三角形各顶点的权重，因此对重心坐标的顶点数据生成有一定要求，在共享数据的绘制方法中（gl.drawElements）存在问题，在现阶段暂无解决方案。

如果基于几何着色器，可以结合图元装配所涉及的三个顶点计算距离来实现，无需借助重心坐标系，该方案会在下一篇文档进行讲解。（webgl无几何着色器）

![共享顶点的权重分配问题](shared.png)

#### 本质上是边缘着色，并非实际意义的描边
在这个例子中，我们使用smoothstep可以产生更圆滑的着色效果，然而lineWidth无法设置太大的值，会影响渲染效果。

lineWidth设置为5的例子，线的周围出现模糊

![smoothstep在线宽为5时的效果](smooth-wide.png)

另一种方式可以将smoothstep改为step，不会出现模糊，但是边缘会变得尖锐。

```glsl
varying vec3 vBarycentric;
const float lineWidth = 2.5;

float computeAlpha(vec3 barycentric){
  vec3 d=fwidth(barycentric);
  vec3 a3=step(d*lineWidth,barycentric);
  return mix(1.,0.,min(min(a3.x,a3.y),a3.z));
}
```

lineWidth设置为2.5的例子，模糊效果消失

![step在线宽为2.5时的效果](step-wide.png)

从图上看出，lineWidth实际代表的是距离边缘的距离，设置过大产生了违和感。

### 备注——关于smoothstep函数
smoothstep函数可以返回0到1的平滑插值，该函数接收三个参数，分别为下限a、上限b和对比参考值x。

当x<a，返回0。

当x>b，返回1。

当a<x<b，基于x返回介于a和b之间的三次 Hermite 插值。

![smoothstep插值曲线](smoothstep.png)

### 参考：
【1】[https://developer.download.nvidia.com/cg/ddx.html](https://developer.download.nvidia.com/cg/ddx.html)

【2】[https://developer.download.nvidia.com/cg/ddy.html](https://developer.download.nvidia.com/cg/ddy.html)

【3】[https://developer.download.nvidia.com/cg/fwidth.html](https://developer.download.nvidia.com/cg/fwidth.html)

【4】[https://developer.nvidia.com/sites/all/modules/custom/gpugems/books/GPUGems/gpugems_ch25.html](https://developer.nvidia.com/sites/all/modules/custom/gpugems/books/GPUGems/gpugems_ch25.html)

【5】[https://stackoverflow.com/questions/24839857/wireframe-shader-issue-with-barycentric-coordinates-when-using-shared-vertices](https://stackoverflow.com/questions/24839857/wireframe-shader-issue-with-barycentric-coordinates-when-using-shared-vertices)

【6】[https://www.scratchapixel.com/lessons/3d-basic-rendering/rasterization-practical-implementation/rasterization-stage.html](https://www.scratchapixel.com/lessons/3d-basic-rendering/rasterization-practical-implementation/rasterization-stage.html)
