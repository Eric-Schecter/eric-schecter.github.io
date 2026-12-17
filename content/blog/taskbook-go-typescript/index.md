+++
title = "用 Go + TypeScript 搭建任务记录面板（一）"
date = "2026-12-16T20:39:00+08:00"
description = "从前端视角理解 Go 后端，跟着一次任务提交，看请求如何经过 Gin 和 GORM，最终写入 SQLite。"
blogCategories = ["work", "engineering"]
blogOrder = 32
+++

### 背景介绍

在 AI 工具提效和业务演进的背景下，近期开始尝试从前端向全栈方向拓展（其实是 AI 冲击和公司业务调整）。

本系列计划分为两篇，记录基于 **Go + TypeScript** 搭建「任务记录面板」的全栈摸索过程，尝试用前端视角去理解后端概念。

### 效果呈现

登录页面：支持用户注册与登录验证

![用户注册与登录验证](login.gif)

数据交互页面：支持任务的增删改查与数据持久化

![任务列表与任务编辑操作](tasks.gif)

### 文件结构

项目采用前后端分离的目录结构，拆分为 `frontend`、`backend` 和 `database` 三个模块：

```text
project/
├── frontend/                    # 前端
│   ├── src/
│   │   ├── api/                 # API 请求层
│   │   │   ├── request.ts       # 封装 HTTP 请求
│   │   │   ├── auth.ts          # 用户认证接口
│   │   │   └── tasks.ts         # 任务增删改查接口
│   │   │
│   │   ├── components/          # 公共组件
│   │   │   ├── Dialog.tsx       # 弹窗组件
│   │   │   ├── TaskEditor.tsx   # 任务编辑表单
│   │   │   └── TaskMark.tsx     # 任务簿图标
│   │   │
│   │   ├── pages/               # 页面
│   │   │   ├── Login.tsx        # 注册与登录页面
│   │   │   └── Tasks.tsx        # 任务管理页面
│   │   │
│   │   ├── main.tsx             # 前端程序入口
│   │   ├── App.tsx              # 根组件、登录状态管理
│   │   ├── style.css            # 全局样式
│   │   └── tasks.css            # 任务页面样式
│   │
│   ├── index.html               # HTML 入口
│   ├── package.json             # 前端依赖与运行命令
│   ├── package-lock.json        # 依赖版本锁定
│   ├── tsconfig.json            # TypeScript 配置
│   └── vite.config.ts           # Vite 构建与代理配置
│
├── backend/                     # 后端
│   ├── main.go                  # 服务入口、HTTP 路由
│   ├── auth.go                  # 注册、登录、会话管理
│   ├── tasks.go                 # 任务增删改查业务逻辑
│   ├── models.go                # 数据模型、数据库连接
│   ├── api_test.go              # 用户认证测试
│   ├── tasks_test.go            # 任务接口测试
│   ├── go.mod                   # Go 模块与依赖管理
│   └── go.sum                   # 依赖完整性校验
│
├── database/                    # 数据库
│   └── tasks.db                 # SQLite 数据文件
│
├── start.command                # macOS 启动脚本
├── start.bat                    # Windows 启动脚本
├── .gitignore                   # Git 忽略规则
└── README.md                    # 项目说明
```

#### 技术选型与职责类比

后端核心组件与前端/Node 生态做个对应：

- **Gin（Web 框架）**：负责接收 HTTP 请求、分发路由、解析参数与返回响应，可类比 Node 生态中的 **Express**。
- **GORM（ORM 框架）**：负责把 Go 结构体映射为数据库表，用代码方式完成增删改查而无需手写大量 SQL，可类比 **Prisma**。
- **SQLite（数据库）**：轻量级嵌入式数据库，数据直接存放在 `database/tasks.db` 文件中。相比 MySQL，优点是无需安装和运维独立的数据库服务。

### 数据流转与请求全链路

数据流转示意图如下：

[![任务面板从前端请求到后端存储的数据流转示意图](request-flow.png)](request-flow.png)

以用户在页面上 **新建或修改一条任务** 为例，一次完整请求在各个文件间的职责分工如下：

1. **前端视图层**（`pages/Tasks.tsx`）：捕获用户表单提交，调用接口函数。
2. **前端请求层**（`api/tasks.ts` → `api/request.ts`）：统一封装 HTTP 请求、附带登录凭证并处理异常。
3. **后端路由入口**（`backend/main.go`）：Gin 接收请求，按路径匹配对应处理函数（受保护接口会先经过登录态校验）。
4. **后端业务层**（`backend/auth.go` / `backend/tasks.go`）：校验请求参数、确认当前用户身份、执行具体业务逻辑。
5. **数据持久化层**（`backend/models.go` → `database/tasks.db`）：通过 GORM 将变更写入 SQLite，再将结果以 JSON 形式逐层返回给前端刷新视图。

### 前后端文件对比

| 用途 | 前端 | 后端 |
| --- | --- | --- |
| 源代码 | `.ts`、`.tsx` | `.go` |
| 依赖声明 | `package.json` | `go.mod` |
| 版本锁定与完整性校验 | `package-lock.json` | `go.mod` + `go.sum` |
| 依赖存储 | `node_modules/` | Go 全局模块缓存 |

### Go 项目构建一般流程

**第一步：初始化项目**

```bash
mkdir backend
cd backend

# 初始化 Go 模块，taskbook 为模块名称
go mod init taskbook
```

执行后会在目录下生成 `go.mod` 文件，相当于前端执行 `npm init` 生成 `package.json`。

**第二步：安装第三方依赖**

```bash
# 安装 Gin
go get github.com/gin-gonic/gin

# 安装 GORM
go get gorm.io/gorm

# 安装 SQLite 驱动
go get gorm.io/driver/sqlite
```

执行后会自动更新 `go.mod` 并生成 `go.sum`。

**第三步：编写业务代码**

```go
package main // 声明当前包为可执行程序入口包

import "github.com/gin-gonic/gin" // 导入第三方 Web 框架 Gin

func main() { // 程序入口函数
    r := gin.Default()
    r.Run(":8080")
}
```

**日常依赖管理技巧：`go mod tidy`**

在 Go 日常开发中，可以先在代码里写好 `import`，然后统一执行：

```bash
go mod tidy
```

它会自动拉取代码中用到但尚未下载的依赖，同时清理已经删除、不再引用的依赖，类似自动整理 `package.json` 与锁文件。

### 项目启动指令

以我们当前的项目文件结构为例：

```bash
# 打开前端文件夹
cd frontend

# 安装前端依赖
npm install

# 构建前端项目
npm run build

# 打开后端文件夹
cd ../backend

# 启动 Go 项目
go run .
```

### 小结

我们从宏观上跑通了一个 Go + TS 全栈项目的整体脉络：前后端目录如何分层、请求怎样穿过 Gin 和 GORM 落到 SQLite、Go 的工程体系与 Node 有哪些异同，以及如何构建前端并启动后端服务。
