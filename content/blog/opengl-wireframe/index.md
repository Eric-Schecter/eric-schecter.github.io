+++
title = "在 OpenGL 中用几何着色器绘制网格边框"
date = "2023-02-25T23:38:00+08:00"
description = "在共享顶点的网格上，用几何着色器逐个三角形分配重心坐标，或直接计算顶点到对边的距离。"
blogCategories = ["rendering", "work"]
blogOrder = -1
+++

### 最终效果图

![OpenGL 几何着色器绘制的网格边框](cover.png)

### 背景说明

在[上一篇文章](/blog/webgl-wireframe/)的边框线实现中，WebGL 基于重心坐标系在共享顶点数据的情况下无法正确分配权重值，对使用场景存在一定限制。针对这一问题，本文介绍两种基于 OpenGL 几何着色器的解决方案：分配重心坐标系权重，以及计算点到各边的距离。

[GitHub · Eric-Schecter/wireframe-demo](https://github.com/Eric-Schecter/wireframe-demo)

### 几何着色器

在传统的渲染管线中，我们可以通过顶点着色器和片元着色器，分别对每个顶点和每个片元进行数据处理。OpenGL 3.2 将几何着色器纳入核心规范。它是介于顶点着色器和片元着色器之间的可选阶段，有两个主要特点：

1. 对每个图元进行处理
2. 可以改变输出的图元类型

在边框线实现中，我们通过几何着色器，可以结合图元装配的各顶点数据，使得更多算法实现成为可能。

![几何着色器在渲染管线中的位置](pipeline.png)

### 基于重心坐标系

在之前的边框线实现中，我们借由顶点数据传入重心坐标系权重值，经由渲染管线插值处理，判断片元与三角面片各边的远近。该方法在共享顶点数据的绘制方式中存在限制，无法正确地分配各个顶点的重心权重值。

但是在几何着色器中，数据以图元为单位进行处理，因此即使在共享顶点数据的情况下，我们依旧可以正确分配权重值。

以下为几何着色器的代码，针对三个顶点分别分配不同的权重值即可：

```glsl
#version 460

layout(triangles) in;
layout(triangle_strip, max_vertices = 3) out;

in gl_PerVertex
{
    vec4 gl_Position;
    float gl_PointSize;
    float gl_ClipDistance[];
} gl_in[];

out gl_PerVertex
{
    vec4 gl_Position;
    float gl_PointSize;
    float gl_ClipDistance[];
};

out GS_FS_INTERFACE
{
    vec3 barycentric;
} my_gs_out;

void main() {
    for (int i = 0; i < gl_in.length(); i++) {
        gl_Position = gl_in[i].gl_Position;
        my_gs_out.barycentric = vec3(
            i % 3 == 0 ? 1 : 0,
            i % 3 == 1 ? 1 : 0,
            i % 3 == 2 ? 1 : 0
        );
        EmitVertex();
    }
    EndPrimitive();
}
```

### 基于点到各边距离

在上述方法中，我们在片元着色器中拿到经过插值处理的重心权重值，进行点离各边距离的判断。

借助几何着色器，我们可以直接传递点到各边的距离，在片元着色器中判断各边距离的最小值是否小于线宽，进行着色。

基本思路是：

1. 计算图元三角形面积
2. 计算顶点所对边长度
3. 计算顶点离对边距离

![根据三角形面积与对边长度计算顶点到对边的距离](distances.png)

以下为基于世界空间计算的几何着色器部分代码。这里的 `area` 是三角形面积的两倍，除以对边长度即可得到对应的高。

```glsl
out GS_FS_INTERFACE
{
    vec3 dist;
} my_gs_out;

void main() {
    vec3 p0 = gl_in[0].gl_Position.xyz;
    vec3 p1 = gl_in[1].gl_Position.xyz;
    vec3 p2 = gl_in[2].gl_Position.xyz;

    vec3 edge0 = p2 - p1;
    vec3 edge1 = p2 - p0;
    vec3 edge2 = p1 - p0;

    float area = length(cross(edge0, edge1));

    for (int i = 0; i < gl_in.length(); i++) {
        gl_Position = gl_in[i].gl_Position;
        my_gs_out.dist = vec3(
            i % 3 == 0 ? area / length(edge0) : 0,
            i % 3 == 1 ? area / length(edge1) : 0,
            i % 3 == 2 ? area / length(edge2) : 0
        );
        EmitVertex();
    }

    EndPrimitive();
}
```

以下为 NDC 空间计算的几何着色器部分代码。

```glsl
out GS_FS_INTERFACE
{
    vec3 dist;
} my_gs_out;

void main() {
    vec2 p0 = gl_in[0].gl_Position.xy / gl_in[0].gl_Position.w;
    vec2 p1 = gl_in[1].gl_Position.xy / gl_in[1].gl_Position.w;
    vec2 p2 = gl_in[2].gl_Position.xy / gl_in[2].gl_Position.w;

    vec2 edge0 = p2 - p1;
    vec2 edge1 = p2 - p0;
    vec2 edge2 = p1 - p0;

    // shoelace formula
    float area = abs(edge0.x * edge1.y - edge0.y * edge1.x);

    for (int i = 0; i < gl_in.length(); i++) {
        gl_Position = gl_in[i].gl_Position;
        my_gs_out.dist = vec3(
            i % 3 == 0 ? area / length(edge0) * gl_in[i].gl_Position.w : 0,
            i % 3 == 1 ? area / length(edge1) * gl_in[i].gl_Position.w : 0,
            i % 3 == 2 ? area / length(edge2) * gl_in[i].gl_Position.w : 0
        );
        EmitVertex();
    }

    EndPrimitive();
}
```

以下为 fragment shader 部分代码。

```glsl
#version 460

in GS_FS_INTERFACE
{
    vec3 dist;
} fs_in;

const vec3 color = vec3(1.f, 0.64f, 0.f);

out vec4 fColor;

void main() {
    float minDis = min(fs_in.dist.x, min(fs_in.dist.y, fs_in.dist.z));
    fColor = vec4(color, 1.f - minDis);
}
```

### 参考

【1】[How to make a wire frame shader](https://edom18.medium.com/how-to-make-a-wire-frame-shader-3c2ad67ec59)

【2】《OpenGL 编程指南》（第 9 版）
